import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { isAPIError } from "better-auth/api";
import { createStaffSchema } from "../../../shared/schemas/auth";
import { createAuth } from "../../auth";
import { getDb, users } from "../../db";
import type { AppEnv } from "../../types";
import { apiError, parseJson } from "../../utils/http";

export const adminStaffRoutes = new Hono<AppEnv>();

// [ADMIN] POST /api/admin/staff - Cấp tài khoản Staff mới
adminStaffRoutes.post("/staff", async (c) => {
  const db = getDb(c.env.DB);
  const { name, email, password } = await parseJson(c, createStaffSchema);

  // Kiểm tra email đã tồn tại trong bảng users chưa
  const existingUser = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUser.length > 0) {
    return apiError(
      c,
      409,
      "CONFLICT",
      "Email này đã được sử dụng trong hệ thống",
    );
  }

  try {
    const auth = createAuth(c.env);
    const created = await auth.api.createUser({
      body: { name, email, password },
      headers: c.req.raw.headers,
    });

    return c.json(
      {
        id: created.user.id,
        name: created.user.name,
        email: created.user.email,
        role: "staff",
        createdAt: created.user.createdAt,
      },
      201,
    );
  } catch (error) {
    if (
      isAPIError(error) &&
      error.body?.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
    ) {
      return apiError(
        c,
        409,
        "CONFLICT",
        "Email này đã được sử dụng trong hệ thống",
      );
    }
    console.error(JSON.stringify({ event: "staff_create_failed" }));
    return apiError(
      c,
      500,
      "INTERNAL_ERROR",
      "Không thể tạo tài khoản nhân viên",
    );
  }
});

// [ADMIN] GET /api/admin/staff - Xem danh sách nhân viên Staff
adminStaffRoutes.get("/staff", async (c) => {
  const db = getDb(c.env.DB);

  const staffList = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.role, "staff"))
    .orderBy(desc(users.createdAt));

  return c.json(staffList);
});
