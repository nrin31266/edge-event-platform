import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { readD1Migrations } from "@cloudflare/vitest-plugin";
import { afterAll, beforeAll, expect, it } from "vitest";
import {
  createTestHarness,
  type TestHarness,
  unstable_readConfig,
} from "wrangler";

const root = path.resolve(import.meta.dirname, "../..");
const laptop = "http://localhost:5173";
const phone = "http://192.168.1.13:5173";
const production = "https://events.example.test";
let directory: string;
let server: TestHarness;

beforeAll(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "admin-auth-lan-"));
  const config = unstable_readConfig({
    config: path.join(root, "wrangler.json"),
  });
  server = createTestHarness({
    root: directory,
    workers: [true, false].map((development, index) => ({
      config: {
        name: development ? "auth-lan-dev" : "auth-lan-production",
        main: path.join(root, "src/worker/index.ts"),
        compatibility_date: config.compatibility_date,
        compatibility_flags: config.compatibility_flags,
        // Exercise the same DEV flag Vite substitutes, in a bundled Worker
        // outside the Workers Vitest loader (including real auth failures).
        define: { "import.meta.env": JSON.stringify({ DEV: development }) },
        vars: {
          APP_URL: development ? laptop : production,
          BETTER_AUTH_URL: development ? laptop : production,
          BETTER_AUTH_SECRET: "test-only-better-auth-secret-at-least-32-chars",
          BREVO_API_KEY: "",
        },
        d1_databases: [
          {
            binding: "DB",
            database_name: `auth-lan-${index}`,
            database_id: `00000000-0000-0000-0000-00000000000${index}`,
            migrations_dir: path.join(root, "drizzle"),
          },
        ],
      },
    })),
  });
  await server.listen();
  const seed = await readD1Migrations(path.join(root, "scripts/fixtures"));
  for (const name of ["auth-lan-dev", "auth-lan-production"]) {
    const worker = server.getWorker<Env>(name);
    await worker.applyD1Migrations("DB");
    const { DB } = await worker.getEnv();
    await DB.batch(seed[0].queries.map((query) => DB.prepare(query)));
  }
});
afterAll(async () => {
  try {
    await server?.close();
    if (server)
      expect(server.getLogs().filter((log) => log.level === "error")).toEqual(
        [],
      );
  } finally {
    if (directory) await rm(directory, { recursive: true, force: true });
  }
});

function signIn(
  origin: string,
  password = "LocalDemo!2026",
  email = "admin@example.com",
  development = true,
) {
  return server
    .getWorker(development ? "auth-lan-dev" : "auth-lan-production")
    .fetch(`${origin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email, password }),
    });
}

it.each([laptop, phone])(
  "supports cookie login, Admin API, session restoration and logout at %s in development",
  async (origin) => {
    const worker = server.getWorker("auth-lan-dev");
    const response = await signIn(origin);
    expect(response.status).toBe(200);
    // Assert cookie attributes without printing cookie/token contents.
    const header = response.headers.get("Set-Cookie") || "";
    expect(header.startsWith("better-auth.session_token=")).toBe(true);
    expect(/; HttpOnly/i.test(header)).toBe(true);
    expect(/; SameSite=Lax/i.test(header)).toBe(true);
    expect(/; Path=\//i.test(header)).toBe(true);
    expect(/; Secure(?:;|$)/i.test(header)).toBe(false);
    expect(/; Domain=/i.test(header)).toBe(false);
    const cookie = header.split(";")[0];
    const session = await worker.fetch(`${origin}/api/auth/get-session`, {
      headers: { Cookie: cookie },
    });
    expect(session.status).toBe(200);
    await expect(session.json()).resolves.toMatchObject({
      user: { email: "admin@example.com", role: "admin" },
    });
    expect(
      (
        await worker.fetch(`${origin}/api/admin/events`, {
          headers: { Cookie: cookie },
        })
      ).status,
    ).toBe(200);

    // Cookie-authenticated cross-origin mutations remain CSRF-protected.
    const blocked = await worker.fetch(`${origin}/api/auth/sign-out`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: "http://untrusted.example.test",
      },
      body: "{}",
    });
    expect(blocked.status).toBe(403);
    await expect(blocked.json()).resolves.toMatchObject({
      code: "INVALID_ORIGIN",
    });
    const logout = await worker.fetch(`${origin}/api/auth/sign-out`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookie,
        Origin: origin,
      },
      body: "{}",
    });
    expect(logout.status).toBe(200);
    await expect(
      (
        await worker.fetch(`${origin}/api/auth/get-session`, {
          headers: { Cookie: cookie },
        })
      ).json(),
    ).resolves.toBeNull();
  },
);
it("returns wrong-password 401 after accepting the LAN origin", async () => {
  const response = await signIn(phone, "WrongPassword!2026");
  expect(response.status).toBe(401);
  expect(response.headers.has("Set-Cookie")).toBe(false);
  await expect(response.json()).resolves.toMatchObject({
    code: "INVALID_EMAIL_OR_PASSWORD",
  });
});
it.each([
  "http://untrusted.example.test",
  "http://192.168.1.14:5173",
  "http://192.168.1.13:5174",
  "https://192.168.1.13:5173",
  "http://192.168.1.13.evil.example.test:5173",
])(
  "rejects origins outside the exact development allowlist: %s",
  async (origin) => {
    const response = await signIn(origin);
    expect(response.status).toBe(403);
    expect(response.headers.has("Set-Cookie")).toBe(false);
    await expect(response.json()).resolves.toMatchObject({
      code: "INVALID_ORIGIN",
    });
  },
);
it("keeps Staff denied on the LAN Admin API", async () => {
  const response = await signIn(phone, "LocalDemo!2026", "staff@example.com");
  expect(response.status).toBe(200);
  const cookie = response.headers.get("Set-Cookie")?.split(";")[0];
  if (!cookie) throw new Error("Missing isolated test session");
  const denied = await server
    .getWorker("auth-lan-dev")
    .fetch(`${phone}/api/admin/events`, { headers: { Cookie: cookie } });
  expect(denied.status).toBe(403);
  await expect(denied.json()).resolves.toMatchObject({
    error: { code: "FORBIDDEN" },
  });
});
it("does not trust local HTTP origins in production and retains secure host-only cookies", async () => {
  for (const origin of [laptop, phone]) {
    const denied = await signIn(
      origin,
      "LocalDemo!2026",
      "admin@example.com",
      false,
    );
    expect(denied.status).toBe(403);
    expect(denied.headers.has("Set-Cookie")).toBe(false);
    await expect(denied.json()).resolves.toMatchObject({
      code: "INVALID_ORIGIN",
    });
  }
  const response = await signIn(
    production,
    "LocalDemo!2026",
    "admin@example.com",
    false,
  );
  expect(response.status).toBe(200);
  const header = response.headers.get("Set-Cookie") || "";
  expect(header.startsWith("__Secure-better-auth.session_token=")).toBe(true);
  expect(/; Secure(?:;|$)/i.test(header)).toBe(true);
  expect(/; HttpOnly/i.test(header)).toBe(true);
  expect(/; SameSite=Lax/i.test(header)).toBe(true);
  expect(/; Domain=/i.test(header)).toBe(false);
});
