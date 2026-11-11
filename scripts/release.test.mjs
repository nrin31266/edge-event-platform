import assert from "node:assert/strict";
import test from "node:test";
import { assertMigrations, assertTarget, smoke } from "./release.mjs";

const production = {
  name: "demo",
  vars: {
    APP_URL: "https://demo.example",
    BETTER_AUTH_URL: "https://demo.example",
  },
  d1_databases: [{ binding: "DB", database_id: "real-id" }],
};
test("rejects a local or mismatched build before deploy", () => {
  assertTarget(production, production);
  assert.throws(() =>
    assertTarget({ ...production, name: "local" }, production),
  );
  assert.throws(() =>
    assertTarget(
      { ...production, vars: { APP_URL: "http://localhost" } },
      production,
    ),
  );
  assert.throws(() =>
    assertTarget({ ...production, d1_databases: [] }, production),
  );
});
test("pending migrations and an unexpected remote schema block release", () => {
  assertMigrations(["0000.sql"], [{ name: "0000.sql" }]);
  assert.throws(
    () => assertMigrations(["0000.sql", "0001.sql"], [{ name: "0000.sql" }]),
    /pending/,
  );
  assert.throws(
    () => assertMigrations(["0000.sql"], [{ name: "other.sql" }]),
    /Unexpected/,
  );
});
const good = (url) =>
  new Response(
    url.endsWith("/api/")
      ? JSON.stringify({ name: "Cloudflare" })
      : url.endsWith("/api/health/db")
        ? JSON.stringify({ status: "healthy", d1: { is_alive: 1 } })
        : '<html><title>Edge Event Platform</title><div id="root"></div><script type="module" src="/assets/app.js"></script></html>',
    {
      headers: {
        "content-type": url.includes("/api/")
          ? "application/json"
          : "text/html",
      },
    },
  );
test("smoke checks API, D1, and frontend bodies and retries transient failures", async () => {
  let calls = 0;
  await smoke(
    "https://demo.example",
    async (url) =>
      ++calls === 1 ? new Response("unavailable", { status: 503 }) : good(url),
    async () => {},
  );
  assert.equal(calls, 4);
});
test("smoke rejects a status-200 error page after bounded attempts", async () => {
  let calls = 0;
  await assert.rejects(
    smoke(
      "https://demo.example",
      async () => {
        calls++;
        return new Response("wrong body");
      },
      async () => {},
    ),
  );
  assert.equal(calls, 3);
});
