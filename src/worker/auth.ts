import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { admin, bearer } from "better-auth/plugins";
import { getDb } from "./db";
import * as schema from "./db/schema";

/**
 * Khởi tạo Better Auth instance cho Cloudflare Workers (Request-scoped factory pattern)
 * Do Cloudflare Workers truyền D1 binding qua env của từng request,
 * auth instance được tạo linh hoạt theo env hiện tại.
 */
export function createAuth(env: Env) {
  const db = getDb(env.DB);

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
      },
    }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL || env.APP_URL || "http://localhost:5173",
    // Exact local test origins only. Vite removes this allowlist in production;
    // non-Vite runtimes also default to the configured baseURL alone.
    trustedOrigins:
      import.meta.env?.DEV === true
        ? ["http://localhost:5173", "http://192.168.1.13:5173"]
        : undefined,
    logger: {
      disabled: true,
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "staff",
          input: false, // Ngăn chặn người dùng tự gán role khi đăng ký
        },
      },
    },
    plugins: [
      bearer(),
      admin({
        adminRoles: ["admin"],
        defaultRole: "staff",
      }),
    ],
  });
}

export type AuthInstance = ReturnType<typeof createAuth>;
