import { env, exports } from "cloudflare:workers";
import { beforeEach, expect, it } from "vitest";
import { createAdminAuthClient } from "../../src/react-app/features/admin/auth-client";
import {
  createLoginSubmitter,
  signOutAdmin,
} from "../../src/react-app/features/admin/auth-actions";
import { getAdminAccess } from "../../src/react-app/features/admin/access";

beforeEach(async () => {
  // The Vitest D1 binding is isolated; never seed the developer's local database.
  const testEnv = env as Env & { TEST_SEED: string[] };
  await env.DB.batch(testEnv.TEST_SEED.map((query) => env.DB.prepare(query)));
});

function browserClient() {
  let cookie = "";
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    if (
      url.origin !== "http://localhost:5173" ||
      !url.pathname.startsWith("/api/auth/")
    )
      throw new Error("External auth requests forbidden in test");
    const headers = new Headers(init?.headers);
    headers.set("Origin", url.origin);
    if (cookie) headers.set("Cookie", cookie);
    const response = await exports.default.fetch(
      new Request(url.href, {
        method: init?.method,
        body: init?.body,
        headers,
      }),
    );
    const setCookie = response.headers.get("Set-Cookie");
    if (setCookie) cookie = setCookie.split(";")[0];
    return response;
  };
  const options = { baseURL: "http://localhost:5173", fetch };
  return {
    client: createAdminAuthClient(options),
    reload: () => createAdminAuthClient(options),
  };
}

it("restores an Admin cookie session on fresh navigation and revokes it on logout", async () => {
  const browser = browserClient();
  const { client } = browser;
  const anonymous = await client.getSession();
  expect(anonymous.data).toBeNull();
  expect(
    await createLoginSubmitter(client)({
      email: "admin@example.com",
      password: "LocalDemo!2026",
    }),
  ).toEqual({ status: "success" });
  const restored = await browser.reload().getSession();
  const access = getAdminAccess({
    ...restored,
    isPending: false,
    isRefetching: false,
  });
  expect(access.kind).toBe("admin");
  if (access.kind === "admin")
    expect(access.user.email).toBe("admin@example.com");
  expect(await signOutAdmin(client)).toBeNull();
  expect((await client.getSession()).data).toBeNull();
});

it("signs in Staff successfully but blocks the Admin shell", async () => {
  const { client } = browserClient();
  expect(
    await createLoginSubmitter(client)({
      email: "staff@example.com",
      password: "LocalDemo!2026",
    }),
  ).toEqual({ status: "success" });
  const session = await client.getSession();
  expect(
    getAdminAccess({ ...session, isPending: false, isRefetching: false }).kind,
  ).toBe("forbidden");
});

it("maps native HTTP 401 to a Vietnamese error and keeps a null session anonymous", async () => {
  // Real wrong-password verification runs in runtime/admin-auth-http.test.ts.
  // Here only the HTTP boundary is controlled; the Better Auth client and
  // frontend submission/error mapping remain real.
  const client = createAdminAuthClient({
    baseURL: "http://localhost:5173",
    fetch: async (input, init) => {
      const url = new URL(String(input));
      expect(url.origin).toBe("http://localhost:5173");
      if (url.pathname === "/api/auth/sign-in/email") {
        expect(init?.method).toBe("POST");
        expect(JSON.parse(String(init?.body))).toEqual({
          email: "admin@example.com",
          password: "WrongPassword!2026",
        });
        return Response.json(
          {
            code: "INVALID_EMAIL_OR_PASSWORD",
            message: "Invalid email or password",
          },
          { status: 401 },
        );
      }
      expect(url.pathname).toBe("/api/auth/get-session");
      return Response.json(null);
    },
  });
  const credentials = {
    email: "admin@example.com",
    password: "WrongPassword!2026",
  };
  const native = await client.signIn.email(credentials);
  expect(native.data).toBeNull();
  expect(native.error).toMatchObject({
    status: 401,
    code: "INVALID_EMAIL_OR_PASSWORD",
  });
  expect(await createLoginSubmitter(client)(credentials)).toEqual({
    status: "error",
    message: "Email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra và thử lại.",
  });
  const session = await client.getSession();
  expect(session.error).toBeNull();
  expect(session.data).toBeNull();
  expect(
    getAdminAccess({ ...session, isPending: false, isRefetching: false }).kind,
  ).toBe("anonymous");
});

it("returns to anonymous when the server-side session expires", async () => {
  const { client, reload } = browserClient();
  await createLoginSubmitter(client)({
    email: "admin@example.com",
    password: "LocalDemo!2026",
  });
  await env.DB.prepare(
    "UPDATE sessions SET expires_at = 0 WHERE user_id = 'usr_admin_01'",
  ).run();
  const expired = await reload().getSession();
  expect(
    getAdminAccess({ ...expired, isPending: false, isRefetching: false }).kind,
  ).toBe("anonymous");
});
