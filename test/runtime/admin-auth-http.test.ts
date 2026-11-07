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
let directory: string;
let server: TestHarness;

beforeAll(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "admin-auth-http-"));
  const config = unstable_readConfig({
    config: path.join(root, "wrangler.json"),
  });
  // A bundled Worker outside Vitest's module loader, with ephemeral D1 and
  // test-only credentials. The temporary root has no developer secret files.
  server = createTestHarness({
    root: directory,
    workers: [
      {
        config: {
          name: "admin-auth-http-test",
          main: path.join(root, "src/worker/index.ts"),
          compatibility_date: config.compatibility_date,
          compatibility_flags: config.compatibility_flags,
          vars: {
            APP_URL: "http://localhost:5173",
            BETTER_AUTH_URL: "http://localhost:5173",
            BETTER_AUTH_SECRET:
              "test-only-better-auth-secret-at-least-32-chars",
            BREVO_API_KEY: "",
          },
          d1_databases: [
            {
              binding: "DB",
              database_name: "admin-auth-http-test",
              database_id: "00000000-0000-0000-0000-000000000000",
              migrations_dir: path.join(root, "drizzle"),
            },
          ],
        },
      },
    ],
  });
  await server.listen();
  const worker = server.getWorker<Env>();
  await worker.applyD1Migrations("DB");
  const { DB } = await worker.getEnv();
  const seed = await readD1Migrations(path.join(root, "scripts/fixtures"));
  await DB.batch(seed[0].queries.map((query) => DB.prepare(query)));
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

it("rejects a real wrong password with HTTP 401 and leaves the session anonymous", async () => {
  const response = await server.fetch(
    "http://localhost:5173/api/auth/sign-in/email",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({
        email: "admin@example.com",
        password: "WrongPassword!2026",
      }),
    },
  );
  expect(response.status).toBe(401);
  expect(response.headers.get("Set-Cookie")).toBeNull();
  await expect(response.json()).resolves.toMatchObject({
    code: "INVALID_EMAIL_OR_PASSWORD",
  });
  const session = await server.fetch(
    "http://localhost:5173/api/auth/get-session",
  );
  expect(session.status).toBe(200);
  await expect(session.json()).resolves.toBeNull();
  const { DB } = await server.getWorker<Env>().getEnv();
  expect(
    await DB.prepare("SELECT count(*) AS count FROM sessions").first(),
  ).toEqual({ count: 0 });

  // Positive control: a missing/broken fixture or an endpoint that always
  // returns 401 must not satisfy the wrong-password regression.
  const valid = await server.fetch(
    "http://localhost:5173/api/auth/sign-in/email",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({
        email: "admin@example.com",
        password: "LocalDemo!2026",
      }),
    },
  );
  expect(valid.status).toBe(200);
  await expect(valid.json()).resolves.toMatchObject({
    user: { email: "admin@example.com", role: "admin" },
  });
});
