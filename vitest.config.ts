import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

process.env.BETTER_AUTH_SECRET ??=
  "test-only-better-auth-secret-at-least-32-chars";
process.env.RESEND_API_KEY ??= "test-only-resend-api-key";

export default defineConfig(async () => {
  const migrations = await readD1Migrations(
    path.join(import.meta.dirname, "drizzle"),
  );

  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: "./wrangler.json" },
        miniflare: {
          bindings: {
            BETTER_AUTH_SECRET:
              "test-only-better-auth-secret-at-least-32-chars",
            RESEND_API_KEY: "test-only-resend-api-key",
            INITIAL_ADMIN_BOOTSTRAP_TOKEN: "test-bootstrap-token",
            TEST_MIGRATIONS: migrations,
          },
        },
      }),
    ],
    test: {
      include: ["test/**/*.test.ts"],
      setupFiles: ["./test/apply-migrations.ts"],
    },
  };
});
