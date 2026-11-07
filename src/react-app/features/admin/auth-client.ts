import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

// Same-origin cookie auth. No Worker imports, env secrets or bearer persistence.
// Injectable transport lets integration tests use the real isolated Hono/D1 app.
export function createAdminAuthClient(
  options: { baseURL?: string; fetch?: typeof globalThis.fetch } = {},
) {
  return createAuthClient({
    baseURL: options.baseURL,
    basePath: "/api/auth",
    plugins: [
      inferAdditionalFields({
        user: { role: { type: "string", input: false } },
      }),
    ],
    fetchOptions: {
      credentials: "include",
      cache: "no-store",
      retry: 0,
      timeout: 15_000,
      ...(options.fetch ? { customFetchImpl: options.fetch } : {}),
    },
    sessionOptions: { refetchOnWindowFocus: true, refetchInterval: 60 },
  });
}

export const authClient = createAdminAuthClient();
export type AdminAuthClient = ReturnType<typeof createAdminAuthClient>;
