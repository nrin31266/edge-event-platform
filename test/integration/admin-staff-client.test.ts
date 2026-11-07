import { env, exports } from "cloudflare:workers";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createAdminStaffApi } from "../../src/react-app/features/admin/staff/api";

const email = "staff-management-ui@example.test";
const input = { name: "Staff UI Test", email, password: "TestOnlyStaff!2026" };
beforeEach(async () => {
  const testEnv = env as Env & { TEST_SEED: string[] };
  await env.DB.batch(testEnv.TEST_SEED.map((query) => env.DB.prepare(query)));
});
afterEach(async () => {
  // Ephemeral test binding only, never the developer's persisted local database.
  for (const table of ["sessions", "accounts"]) {
    await env.DB.prepare(
      `DELETE FROM ${table} WHERE user_id IN (SELECT id FROM users WHERE email = ?)`,
    )
      .bind(email)
      .run();
  }
  await env.DB.prepare("DELETE FROM users WHERE email = ?").bind(email).run();
});
async function client(as = "admin@example.com") {
  const response = await exports.default.fetch(
    "http://localhost:5173/api/auth/sign-in/email",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({ email: as, password: "LocalDemo!2026" }),
    },
  );
  expect(response.status).toBe(200);
  const cookie = response.headers.get("Set-Cookie")?.split(";")[0];
  if (!cookie) throw new Error("Missing test session cookie");
  return createAdminStaffApi(async (path, init) => {
    expect(init?.credentials).toBe("include");
    expect(init?.cache).toBe("no-store");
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
it("lists the real Staff DTO, creates Staff and authenticates the new account without replacing Admin session", async () => {
  const api = await client();
  const existing = await api.list();
  expect(existing).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ email: "staff@example.com", role: "staff" }),
    ]),
  );
  expect(existing.every((staff) => typeof staff.createdAt === "string")).toBe(
    true,
  );
  const created = await api.create(input);
  expect(created).toMatchObject({ name: input.name, email, role: "staff" });
  expect(Number.isFinite(Date.parse(created.createdAt))).toBe(true);
  expect(created).not.toHaveProperty("password");
  expect(await api.list()).toEqual(expect.arrayContaining([created]));
  const response = await exports.default.fetch(
    "http://localhost:5173/api/auth/sign-in/email",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({ email, password: input.password }),
    },
  );
  expect(response.status).toBe(200);
  const body = (await response.json()) as { user: { role: string } };
  expect(body.user.role).toBe("staff");
  expect(await api.list()).toEqual(expect.arrayContaining([created]));
});
it("preserves backend duplicate-email status and code", async () => {
  const api = await client();
  await api.create(input);
  await expect(api.create(input)).rejects.toMatchObject({
    status: 409,
    code: "CONFLICT",
  });
});
it.each(["staff@example.com", "expired"])(
  "enforces real Admin authorization (%s)",
  async (identity) => {
    const api = await client(
      identity === "expired" ? "admin@example.com" : identity,
    );
    if (identity === "expired")
      await env.DB.prepare("UPDATE sessions SET expires_at = 0").run();
    const expected =
      identity === "expired"
        ? { status: 401, code: "UNAUTHENTICATED" }
        : { status: 403, code: "FORBIDDEN" };
    await expect(api.list()).rejects.toMatchObject(expected);
    await expect(api.create(input)).rejects.toMatchObject(expected);
    expect(
      await env.DB.prepare("SELECT id FROM users WHERE email = ?")
        .bind(email)
        .first(),
    ).toBeNull();
  },
);
