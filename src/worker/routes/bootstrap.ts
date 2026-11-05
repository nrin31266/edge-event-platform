import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createAuth } from "../auth";
import { getDb, users } from "../db";
import { createStaffSchema } from "../../shared/schemas/auth";
import type { AppEnv } from "../types";

export const bootstrapRoutes = new Hono<AppEnv>();

async function matchesBootstrapToken(provided: string, expected: string) {
  const encoder = new TextEncoder();
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const left = new Uint8Array(providedHash);
  const right = new Uint8Array(expectedHash);
  let difference = 0;
  for (let index = 0; index < left.length; index += 1)
    difference |= left[index] ^ right[index];
  return difference === 0;
}

bootstrapRoutes.post("/bootstrap-admin", async (c) => {
  const token = c.req.header("X-Bootstrap-Token");
  if (
    !token ||
    !(await matchesBootstrapToken(token, c.env.INITIAL_ADMIN_BOOTSTRAP_TOKEN))
  ) {
    return c.json(
      { success: false, error: "Bootstrap token không hợp lệ" },
      403,
    );
  }
  const body = await c.req.json().catch(() => null);
  const parsed = createStaffSchema.safeParse(body);
  if (!parsed.success)
    return c.json({ success: false, error: "Dữ liệu admin không hợp lệ" }, 400);
  const { name, email, password } = parsed.data;
  const db = getDb(c.env.DB);
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "admin"))
    .limit(1);
  if (existing.length)
    return c.json({ success: false, error: "Bootstrap đã hoàn tất" }, 409);
  try {
    const auth = createAuth(c.env);
    const created = await auth.api.signUpEmail({
      body: { name, email, password },
      headers: c.req.raw.headers,
    });
    const updateResult = await c.env.DB.prepare(`
        UPDATE users
        SET role = 'admin'
        WHERE id = ?
          AND NOT EXISTS (SELECT 1 FROM users WHERE role = 'admin')
      `)
      .bind(created.user.id)
      .run();
    if (updateResult.meta.changes === 0) {
      await c.env.DB.prepare("DELETE FROM accounts WHERE user_id = ?")
        .bind(created.user.id)
        .run();
      await db.delete(users).where(eq(users.id, created.user.id));
      return c.json({ success: false, error: "Bootstrap đã hoàn tất" }, 409);
    }
    console.info(JSON.stringify({ event: "bootstrap_admin_created" }));
    return c.json(
      { success: true, data: { id: created.user.id, role: "admin" } },
      201,
    );
  } catch {
    console.error(JSON.stringify({ event: "bootstrap_admin_failed" }));
    return c.json({ success: false, error: "Không thể tạo admin" }, 500);
  }
});
