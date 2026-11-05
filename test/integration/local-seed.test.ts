import { env, exports } from "cloudflare:workers";
import { afterEach, expect, it } from "vitest";

const testEnv = env as Env & { TEST_SEED: string[] };
const seed = () =>
  env.DB.batch(testEnv.TEST_SEED.map((query) => env.DB.prepare(query)));

afterEach(async () => {
  await env.DB.prepare("DELETE FROM registrations").run();
  await env.DB.prepare("DELETE FROM events").run();
  await env.DB.prepare("DELETE FROM users").run();
});

it("seeds usable local accounts and events, and preserves registrations when reseeded", async () => {
  await seed();
  const signIn = async (email: string) => {
    const response = await exports.default.fetch(
      "https://example.test/api/auth/sign-in/email",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "LocalDemo!2026" }),
      },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Set-Cookie")).toContain(
      "better-auth.session_token",
    );
    const body = (await response.json()) as {
      token: string;
      user: { role: string };
    };
    expect(body.token).toEqual(expect.any(String));
    return body;
  };
  expect(
    await env.DB.prepare("SELECT count(*) AS count FROM sessions").first(),
  ).toEqual({ count: 0 });
  const admin = await signIn("admin@example.com");
  const staff = await signIn("staff@example.com");
  expect(admin.user.role).toBe("admin");
  expect(staff.user.role).toBe("staff");
  const adminList = await exports.default.fetch(
    "https://example.test/api/admin/events",
    { headers: { Authorization: `Bearer ${admin.token}` } },
  );
  expect(adminList.status).toBe(200);
  await expect(adminList.json()).resolves.toEqual({
    events: expect.any(Array),
    pagination: { page: 1, limit: 10, total: 5, totalPages: 1 },
  });
  const registrations = await exports.default.fetch(
    "https://example.test/api/admin/events/evt_cloud_2026/registrations",
    { headers: { Authorization: `Bearer ${admin.token}` } },
  );
  await expect(registrations.json()).resolves.toEqual({
    registrations: [],
    pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
  });
  const staffList = await exports.default.fetch(
    "https://example.test/api/admin/staff",
    { headers: { Authorization: `Bearer ${admin.token}` } },
  );
  await expect(staffList.json()).resolves.toMatchObject([
    { id: "usr_staff_01", email: "staff@example.com", role: "staff" },
  ]);
  const blocked = await exports.default.fetch(
    "https://example.test/api/admin/events",
    { headers: { Authorization: `Bearer ${staff.token}` } },
  );
  expect(blocked.status).toBe(403);
  await expect(blocked.json()).resolves.toMatchObject({
    error: { code: "FORBIDDEN" },
  });
  const events = await env.DB.prepare(
    "SELECT status, current_registrations FROM events",
  ).all<{ status: string; current_registrations: number }>();
  expect(events.results.map((row) => row.status).sort()).toEqual([
    "cancelled",
    "completed",
    "draft",
    "published",
    "published",
  ]);
  expect(events.results.every((row) => row.current_registrations === 0)).toBe(
    true,
  );
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO registrations (id, event_id, attendee_name, attendee_email, ticket_code, qr_token_hash, status, created_at, updated_at)
      VALUES ('reg_seed_check', 'evt_cloud_2026', 'Seed Attendee', 'seed@example.test', 'EVT-SEED', 'seed-hash', 'confirmed', 1, 1)`),
    env.DB.prepare(
      "UPDATE events SET current_registrations = 1, title = 'Edited locally', status = 'draft' WHERE id = 'evt_cloud_2026'",
    ),
    env.DB.prepare(
      "UPDATE accounts SET password = 'damaged-local-password' WHERE user_id = 'usr_admin_01'",
    ),
    env.DB.prepare(
      "UPDATE users SET created_at = 1794680000000 WHERE id = 'usr_admin_01'",
    ),
    env.DB.prepare(
      "UPDATE accounts SET created_at = 1794680000000 WHERE id = 'acc_admin_01'",
    ),
  ]);
  await seed();
  expect(
    await env.DB.prepare(
      "SELECT created_at FROM users WHERE id = 'usr_admin_01'",
    ).first(),
  ).toEqual({ created_at: 1794680000 });
  expect(
    await env.DB.prepare(
      "SELECT created_at FROM accounts WHERE id = 'acc_admin_01'",
    ).first(),
  ).toEqual({ created_at: 1794680000 });
  expect(
    await env.DB.prepare("SELECT count(*) AS count FROM users").first(),
  ).toEqual({ count: 2 });
  expect(
    await env.DB.prepare("SELECT count(*) AS count FROM accounts").first(),
  ).toEqual({ count: 2 });
  expect(
    await env.DB.prepare("SELECT count(*) AS count FROM events").first(),
  ).toEqual({ count: 5 });
  expect(
    await env.DB.prepare("SELECT count(*) AS count FROM registrations").first(),
  ).toEqual({ count: 1 });
  expect(
    await env.DB.prepare(
      "SELECT current_registrations, title, status FROM events WHERE id = 'evt_cloud_2026'",
    ).first(),
  ).toEqual({
    current_registrations: 1,
    title: "Edited locally",
    status: "draft",
  });
  expect(
    await env.DB.prepare("SELECT count(*) AS count FROM sessions").first(),
  ).toEqual({ count: 0 });
  const expiredSession = await exports.default.fetch(
    "https://example.test/api/admin/events",
    { headers: { Authorization: `Bearer ${admin.token}` } },
  );
  expect(expiredSession.status).toBe(401);
  await signIn("admin@example.com");
  await signIn("staff@example.com");
});
