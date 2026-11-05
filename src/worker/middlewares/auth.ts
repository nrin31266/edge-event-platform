import { createMiddleware } from "hono/factory";
import { createAuth } from "../auth";
import type { AppEnv } from "../types";

/**
 * Middleware xác thực phiên đăng nhập (Authentication)
 * Sử dụng trực tiếp API getSession của Better Auth để kiểm tra phiên (hỗ trợ cả Cookie và Bearer token).
 */
export const authMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const auth = createAuth(c.env);
  const sessionData = await auth.api.getSession({
    headers: c.req.raw.headers,
  });

  if (!sessionData) {
    return c.json(
      {
        success: false,
        error:
          "Yêu cầu đăng nhập để thực hiện thao tác này (Phiên không hợp lệ hoặc đã hết hạn)",
      },
      401,
    );
  }

  c.set("user", {
    id: sessionData.user.id,
    name: sessionData.user.name,
    email: sessionData.user.email,
    role: (sessionData.user.role as "admin" | "staff") || "staff",
  });

  c.set("session", {
    id: sessionData.session.id,
    userId: sessionData.session.userId,
    token: sessionData.session.token,
    expiresAt:
      sessionData.session.expiresAt instanceof Date
        ? sessionData.session.expiresAt.getTime()
        : Number(sessionData.session.expiresAt),
  });

  await next();
});

/**
 * Middleware kiểm tra quyền hạn dựa trên vai trò (Role-Based Authorization)
 * @param allowedRoles Danh sách vai trò được phép truy cập (vd: ['admin', 'staff'])
 */
export const requireRole = (allowedRoles: ("admin" | "staff")[]) => {
  return createMiddleware<AppEnv>(async (c, next) => {
    const user = c.get("user");
    if (!user || !allowedRoles.includes(user.role)) {
      return c.json(
        {
          success: false,
          error: "Bạn không có quyền thực hiện thao tác này",
        },
        403,
      );
    }
    await next();
  });
};
