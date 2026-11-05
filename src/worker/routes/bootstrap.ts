import { apiError, parseJson } from "../utils/http";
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
    return apiError(c, 403, "FORBIDDEN", "Bootstrap token không hợp lệ");
  }
  const parsed = await parseJson(c, createStaffSchema);
  const { name, email, password } = parsed;
  const db = getDb(c.env.DB);
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "admin"))
    .limit(1);
  if (existing.length)
    return apiError(c, 409, "CONFLICT", "Bootstrap đã hoàn tất");
  let createdUserId: string | undefined;
  let promoted = false;
  try {
    const auth = createAuth(c.env);
    const created = await auth.api.signUpEmail({
      body: { name, email, password },
      headers: c.req.raw.headers,
    });
    createdUserId = created.user.id;
    const updateResult = await c.env.DB.prepare(`
        UPDATE users
        SET role = 'admin'
        WHERE id = ?
          AND NOT EXISTS (SELECT 1 FROM users WHERE role = 'admin')
      `)
      .bind(created.user.id)
      .run();
    if (updateResult.meta.changes === 0) {
      return apiError(c, 409, "CONFLICT", "Bootstrap đã hoàn tất");
    }
    promoted = true;
    console.info(JSON.stringify({ event: "bootstrap_admin_created" }));
    return c.json({ id: created.user.id, role: "admin" }, 201);
  } catch {
    console.error(JSON.stringify({ event: "bootstrap_admin_failed" }));
    return apiError(c, 500, "INTERNAL_ERROR", "Không thể tạo admin");
  } finally {
    if (createdUserId && !promoted) {
      try {
        // Cascades remove credentials/sessions without deleting an already-promoted admin.
        await c.env.DB.prepare(
          "DELETE FROM users WHERE id = ? AND role = 'staff'",
        )
          .bind(createdUserId)
          .run();
      } catch {
        console.error(
          JSON.stringify({ event: "bootstrap_admin_cleanup_failed" }),
        );
      }
    }
  }
});
