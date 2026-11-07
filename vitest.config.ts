import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

process.env.BETTER_AUTH_SECRET ??=
  "test-only-better-auth-secret-at-least-32-chars";
process.env.BREVO_API_KEY = "test-only-brevo-api-key";
process.env.INITIAL_ADMIN_BOOTSTRAP_TOKEN ??= "test-bootstrap-token";

export default defineConfig(async () => {
  const migrations = await readD1Migrations(
    path.join(import.meta.dirname, "drizzle"),
  );
  const seed = await readD1Migrations(
    path.join(import.meta.dirname, "scripts/fixtures"),
  );

  const workers = {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: "./wrangler.json" },
        miniflare: {
          bindings: {
            BETTER_AUTH_SECRET:
              "test-only-better-auth-secret-at-least-32-chars",
            BREVO_API_KEY: "test-only-brevo-api-key",
            BREVO_FROM_EMAIL: "tickets@example.test",
            INITIAL_ADMIN_BOOTSTRAP_TOKEN: "test-bootstrap-token",
            TEST_MIGRATIONS: migrations,
            TEST_SEED: seed[0].queries,
          },
        },
      }),
    ],
    test: {
      name: "workers",
      include: ["test/**/*.test.ts"],
      exclude: ["test/runtime/**"],
      setupFiles: ["./test/apply-migrations.ts"],
    },
  };

  return {
    test: {
      projects: [
        workers,
        {
          test: {
            name: "auth-http",
            environment: "node",
            include: ["test/runtime/**/*.test.ts"],
            hookTimeout: 60_000,
            testTimeout: 30_000,
          },
        },
      ],
    },
  };
});
