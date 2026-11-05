import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it } from "vitest";

const createdUserIds: string[] = [];
const now = 1_800_000_000_000;

async function seedAdminSession() {
  const adminId = `usr_staff_admin_${crypto.randomUUID().slice(0, 8)}`;
  const token = `staff-admin-${crypto.randomUUID()}`;
  createdUserIds.push(adminId);

  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO users (id, name, email, email_verified, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      adminId,
      "Staff Admin",
      `${adminId}@example.test`,
      1,
      "admin",
      now,
      now,
    ),
    env.DB.prepare(
      "INSERT INTO sessions (id, user_id, token, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(`ses_${adminId}`, adminId, token, now + 86_400_000, now, now),
  ]);

  return token;
}

afterEach(async () => {
  for (const userId of createdUserIds.splice(0)) {
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?")
      .bind(userId)
      .run();
    await env.DB.prepare("DELETE FROM accounts WHERE user_id = ?")
      .bind(userId)
      .run();
    await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(userId).run();
  }
});

describe("staff authentication", () => {
  it("rejects public email-password sign-up", async () => {
    const email = `public-${crypto.randomUUID().slice(0, 8)}@example.test`;

    const response = await exports.default.fetch(
      "https://example.test/api/auth/sign-up/email",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Unauthorized Signup",
          email,
          password: "StrongPassword!123",
        }),
      },
    );
    const user = await env.DB.prepare("SELECT id FROM users WHERE email = ?")
      .bind(email)
      .first<{ id: string }>();

    expect(response.status).toBe(403);
    expect(user).toBeNull();
  });

  it("creates staff with Better Auth and allows that staff member to sign in", async () => {
    const adminToken = await seedAdminSession();
    const email = `staff-${crypto.randomUUID().slice(0, 8)}@example.test`;
    const password = "StrongStaffPassword!123";

    const createResponse = await exports.default.fetch(
      "https://example.test/api/admin/staff",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${adminToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "New Staff", email, password }),
      },
    );
    const created = (await createResponse.json()) as {
      data?: { id?: string };
    };
    const userId = created.data?.id;

    expect(createResponse.status).toBe(201);
    expect(userId).toBeDefined();
    if (!userId) {
      throw new Error("Expected staff creation to return a user ID");
    }
    createdUserIds.push(userId);

    const user = await env.DB.prepare("SELECT role FROM users WHERE id = ?")
      .bind(userId)
      .first<{ role: string }>();
    expect(user?.role).toBe("staff");

    const account = await env.DB.prepare(
      "SELECT password FROM accounts WHERE user_id = ?",
    )
      .bind(userId)
      .first<{ password: string | null }>();
    expect(account?.password).not.toBe(password);
    expect(account?.password).not.toMatch(/^[a-f0-9]{64}$/i);

    const signInResponse = await exports.default.fetch(
      "https://example.test/api/auth/sign-in/email",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      },
    );

    expect(signInResponse.status).toBe(200);
  });
});
