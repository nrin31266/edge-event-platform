import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export function assertTarget(built, expected) {
  assert.equal(
    built.name,
    expected.name,
    "Wrong Worker: rebuild with CLOUDFLARE_ENV=production",
  );
  for (const key of ["APP_URL", "BETTER_AUTH_URL"]) {
    assert.equal(built.vars?.[key], expected.vars[key], `Wrong ${key}`);
    assert.equal(new URL(built.vars[key]).protocol, "https:");
  }
  assert.deepEqual(
    built.d1_databases?.map(({ binding, database_id }) => ({
      binding,
      database_id,
    })),
    expected.d1_databases.map(({ binding, database_id }) => ({
      binding,
      database_id,
    })),
    "Wrong D1 binding",
  );
}

export function assertMigrations(local, applied) {
  const remote = applied.map(({ name }) => name);
  assert(
    remote.every((name) => local.includes(name)),
    "Unexpected remote migrations: review schema before release",
  );
  const pending = local.filter((name) => !remote.includes(name));
  assert.equal(
    pending.length,
    0,
    `Migration pending: ${pending.join(", ")}. Review and apply manually before release.`,
  );
}

export async function smoke(base, request = fetch, pause = setTimeout) {
  const checks = [
    ["/api/", async (r) => (await r.json()).name === "Cloudflare"],
    [
      "/api/health/db",
      async (r) => {
        const body = await r.json();
        return body.status === "healthy" && body.d1?.is_alive === 1;
      },
    ],
    [
      "/",
      async (r) => {
        const body = await r.text();
        return (
          r.headers.get("content-type")?.includes("text/html") &&
          body.includes("<title>Edge Event Platform</title>") &&
          body.includes('id="root"') &&
          /<script[^>]+src="\/assets\//.test(body)
        );
      },
    ],
  ];
  for (const [path, valid] of checks) {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await request(new URL(path, base).href, {
          signal: AbortSignal.timeout(10_000),
          redirect: "error",
        });
        assert.equal(response.status, 200, `HTTP ${response.status}`);
        assert(await valid(response), "Unexpected response body");
        console.log(`Smoke OK ${path} (attempt ${attempt})`);
        break;
      } catch (error) {
        if (attempt === 3)
          throw new Error(
            `Smoke failed ${path} after ${attempt} attempts; deployment may already be live`,
            { cause: error },
          );
        await pause(2000 * attempt);
      }
    }
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const config = JSON.parse(
    readFileSync("wrangler.json", "utf8").replace(/^\/\*[\s\S]*?\*\//, ""),
  );
  const production = config.env.production;
  switch (process.argv[2]) {
    case "target": {
      const redirect = JSON.parse(
        readFileSync(".wrangler/deploy/config.json", "utf8"),
      );
      const built = JSON.parse(
        readFileSync(resolve(".wrangler/deploy", redirect.configPath), "utf8"),
      );
      assertTarget(built, production);
      console.log(
        `Target OK: ${built.name}, DB ${built.d1_databases[0].database_id}, ${built.vars.APP_URL}`,
      );
      break;
    }
    case "migrations": {
      const output = execFileSync(
        "pnpm",
        [
          "exec",
          "wrangler",
          "d1",
          "execute",
          "DB",
          "--config",
          "wrangler.json",
          "--env",
          "production",
          "--remote",
          "--command",
          "SELECT name FROM d1_migrations ORDER BY id",
          "--json",
        ],
        { encoding: "utf8" },
      );
      const result = JSON.parse(output);
      assert.equal(result.length, 1);
      assert.equal(result[0].success, true);
      assertMigrations(
        readdirSync("drizzle").filter((name) => name.endsWith(".sql")),
        result[0].results,
      );
      console.log(
        "No pending migrations; remote migration ledger matches repository.",
      );
      break;
    }
    case "smoke":
      await smoke(production.vars.APP_URL);
      break;
    default:
      throw new Error(
        "Usage: node scripts/release.mjs target|migrations|smoke",
      );
  }
}
