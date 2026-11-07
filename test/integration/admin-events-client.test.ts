import { env, exports } from "cloudflare:workers";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createAdminEventsApi } from "../../src/react-app/features/admin/events/api";

beforeEach(async () => {
  const testEnv = env as Env & { TEST_SEED: string[] };
  await env.DB.batch(testEnv.TEST_SEED.map((query) => env.DB.prepare(query)));
});

afterEach(async () => {
  // Tests share storage within this file. Remove only this test's own rows in
  // the ephemeral binding; never use the developer's persisted D1 directory.
  await env.DB.prepare(
    "DELETE FROM registrations WHERE event_id IN (SELECT id FROM events WHERE slug = 'admin-ui-event')",
  ).run();
  await env.DB.prepare(
    "DELETE FROM events WHERE slug = 'admin-ui-event'",
  ).run();
});

async function client(email = "admin@example.com") {
  const response = await exports.default.fetch(
    "http://localhost:5173/api/auth/sign-in/email",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({ email, password: "LocalDemo!2026" }),
    },
  );
  expect(response.status).toBe(200);
  const cookie = response.headers.get("Set-Cookie")?.split(";")[0];
  if (!cookie) throw new Error("Missing test session cookie");
  return createAdminEventsApi(async (path, init) => {
    expect(init && "credentials" in init && init.credentials).toBe("include");
    const headers = new Headers(init?.headers);
    headers.set("Cookie", cookie);
    return exports.default.fetch(
      new Request(new URL(String(path), "http://localhost:5173"), {
        ...init,
        headers,
      }),
    );
  });
}
const input = {
  title: "Admin UI event",
  slug: "admin-ui-event",
  description: "Test only",
  location: "Hall A",
  startTime: Date.UTC(2026, 11, 1, 2),
  endTime: Date.UTC(2026, 11, 1, 4),
  maxCapacity: 30,
};

it("lists all statuses with pagination, creates a draft and loads/edits it by ID", async () => {
  const api = await client();
  expect((await api.list(1, "all")).pagination.total).toBe(5);
  const created = await api.create(input);
  expect(created).toMatchObject({
    ...input,
    status: "draft",
    currentRegistrations: 0,
    createdBy: "usr_admin_01",
  });
  expect(await api.get(created.id)).toEqual(created);
  const updated = await api.update(created.id, {
    title: "Updated title",
    status: "published",
  });
  expect(updated).toMatchObject({
    title: "Updated title",
    status: "published",
  });
  expect((await api.list(1, "published")).events).toEqual(
    expect.arrayContaining([updated]),
  );
  const page = await api.list(2, "all", undefined, 2);
  expect(page.events).toHaveLength(2);
  expect(page.pagination).toEqual({
    page: 2,
    limit: 2,
    total: 6,
    totalPages: 3,
  });
});
it("keeps real validation, duplicate slug, terminal state and capacity conflicts", async () => {
  const api = await client();
  const event = await api.create(input);
  await expect(api.create(input)).rejects.toMatchObject({
    status: 409,
    code: "CONFLICT",
  });
  await expect(
    api.update(event.id, { endTime: input.startTime }),
  ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
  await env.DB.prepare(
    "UPDATE events SET current_registrations = 3 WHERE id = ?",
  )
    .bind(event.id)
    .run();
  await expect(api.update(event.id, { maxCapacity: 2 })).rejects.toMatchObject({
    status: 409,
    code: "CONFLICT",
  });
  await api.update(event.id, { status: "completed" });
  await expect(
    api.update(event.id, { status: "published" }),
  ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
});
it("reads registrations without exposing QR credentials and supports empty pages", async () => {
  const api = await client();
  const event = await api.create(input);
  expect((await api.registrations(event.id, 1)).registrations).toEqual([]);
  await env.DB.prepare(
    `INSERT INTO registrations (id,event_id,attendee_name,attendee_email,attendee_phone,ticket_code,qr_token_hash,status,created_at,updated_at) VALUES ('reg_admin_ui',?,'Local Attendee','attendee@example.test',NULL,'EVT-ADMIN-UI','test-only-hash','confirmed',1,1)`,
  )
    .bind(event.id)
    .run();
  const result = await api.registrations(event.id, 1);
  expect(result.registrations).toEqual([
    {
      id: "reg_admin_ui",
      attendeeName: "Local Attendee",
      attendeeEmail: "attendee@example.test",
      attendeePhone: null,
      ticketCode: "EVT-ADMIN-UI",
      status: "confirmed",
      checkedInAt: null,
      createdAt: 1,
    },
  ]);
  expect(result.pagination.total).toBe(1);
  expect((await api.registrations(event.id, 2)).registrations).toEqual([]);
  await expect(api.get("missing")).rejects.toMatchObject({ status: 404 });
});
it("rejects Staff and expired cookies through the actual Admin middleware", async () => {
  await expect(
    (await client("staff@example.com")).list(1, "all"),
  ).rejects.toMatchObject({ status: 403 });
  const api = await client();
  await env.DB.prepare("UPDATE sessions SET expires_at = 0").run();
  await expect(api.list(1, "all")).rejects.toMatchObject({ status: 401 });
  await expect(api.create(input)).rejects.toMatchObject({ status: 401 });
});
