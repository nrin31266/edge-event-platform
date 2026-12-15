import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { demoSeedSql } from "./seed-demo.mjs";

const dec1Start = Date.parse("2026-12-01T00:00:00+07:00");
const dec15Start = Date.parse("2026-12-15T00:00:00+07:00");
const dec18End = Date.parse("2026-12-18T23:59:59+07:00");
const dec20End = Date.parse("2026-12-20T23:59:59+07:00");

function setupDb() {
  const db = new DatabaseSync(":memory:");
  for (const name of readdirSync("drizzle").filter((name) =>
    name.endsWith(".sql"),
  )) {
    db.exec(readFileSync(`drizzle/${name}`, "utf8"));
  }
  db.exec(readFileSync("scripts/fixtures/local-d1-seed.sql", "utf8"));
  return db;
}

test("demo seed reset replaces old events with 24 VKU and Da Nang university events", () => {
  const db = setupDb();
  const now = Date.parse("2026-12-16T01:00:00+07:00");
  db.exec(demoSeedSql(now, { local: true, reset: true }));

  const count = (table) =>
    db.prepare(`SELECT count(*) AS count FROM ${table}`).get().count;

  assert.equal(count("events"), 24);
  assert.equal(count("users"), 2);
  assert.equal(count("accounts"), 2);
  assert.ok(count("registrations") > 1500);
  assert.equal(
    count("checkin_logs"),
    db
      .prepare(
        "SELECT count(*) AS count FROM registrations WHERE status = 'checked_in'",
      )
      .get().count,
  );
  assert.ok(count("checkin_logs") > 0);
  assert.equal(
    db
      .prepare(
        "SELECT count(*) AS count FROM events WHERE id = 'evt_cloud_2026'",
      )
      .get().count,
    0,
  );

  const allEvents = db.prepare("SELECT * FROM events").all();
  for (const ev of allEvents) {
    assert.ok(ev.title.length >= 3 && ev.title.length <= 100);
    assert.ok(!ev.title.startsWith("[Demo]"));
    assert.ok(ev.start_time >= dec1Start, `${ev.id} starts before Dec 1`);
    assert.ok(ev.end_time <= dec20End, `${ev.id} ends after Dec 20`);
    assert.ok(ev.image_url?.startsWith("https://"), `${ev.id} image_url`);
    assert.ok(
      ev.description.includes("Điện toán đám mây (Cloud Computing)"),
      `${ev.id} course note`,
    );
    assert.ok(ev.description.includes("• "), `${ev.id} bullet formatting`);
    assert.ok(ev.description.includes("Nguồn: https://"), `${ev.id} source`);
  }
  assert.equal(new Set(allEvents.map((e) => e.image_url)).size, 24);

  const peakEvents = allEvents.filter(
    (e) => e.start_time <= dec18End && e.end_time >= dec15Start,
  );
  assert.ok(peakEvents.length >= 12);

  const byId = (id) => db.prepare("SELECT * FROM events WHERE id = ?").get(id);
  const fullEvent = byId("demo-vku-ic-workshop");
  assert.equal(fullEvent.current_registrations, fullEvent.max_capacity);

  const oneSpotEvent = byId("demo-dut-agora-hackathon");
  assert.equal(
    oneSpotEvent.max_capacity - oneSpotEvent.current_registrations,
    1,
  );

  assert.equal(byId("demo-vku-olp-icpc").status, "completed");
  assert.equal(byId("demo-vku-club-exchange").status, "cancelled");
  assert.equal(byId("demo-due-career-connect").status, "draft");

  const openPublished = db
    .prepare(
      "SELECT count(*) AS count FROM events WHERE deleted_at IS NULL AND status = 'published' AND end_time >= ?",
    )
    .get(dec15Start).count;
  assert.equal(count("event_staff"), openPublished);

  // Repeatable non-reset mode preserves manual edits and cancelled registrations
  db.exec(
    "UPDATE events SET title = 'Edited locally', updated_at = updated_at + 1 WHERE id = 'demo-vku-job-fair'",
  );
  db.exec(
    "UPDATE registrations SET status = 'cancelled' WHERE id = 'demo-reg-vku-ic-workshop-1'",
  );
  db.exec(
    "UPDATE events SET current_registrations = current_registrations - 1 WHERE id = 'demo-vku-ic-workshop'",
  );
  const beforeReseed = db.prepare("SELECT total_changes() AS count").get();
  db.exec(demoSeedSql(now + 60_000, false));
  assert.deepEqual(
    db.prepare("SELECT total_changes() AS count").get(),
    beforeReseed,
  );
  assert.equal(byId("demo-vku-job-fair").title, "Edited locally");
  assert.equal(
    db
      .prepare(
        "SELECT status FROM registrations WHERE id = 'demo-reg-vku-ic-workshop-1'",
      )
      .get().status,
    "cancelled",
  );
  assert.equal(byId("demo-vku-ic-workshop").current_registrations, 29);
});

test("non-reset mode retires unused old demo rows and preserves user-created records", () => {
  const db = new DatabaseSync(":memory:");
  for (const name of readdirSync("drizzle").filter((name) =>
    name.endsWith(".sql"),
  )) {
    db.exec(readFileSync(`drizzle/${name}`, "utf8"));
  }
  db.exec(`INSERT INTO events (id, slug, title, description, location, start_time, end_time, max_capacity, status, created_at, updated_at)
    VALUES
      ('demo-ai-1', 'demo-ai-1', 'Old unused', 'Old desc', 'VKU', 2, 3, 10, 'published', 1, 1),
      ('demo-ai-2', 'demo-ai-2', 'Old edited', 'Old desc', 'VKU', 2, 3, 10, 'published', 1, 2),
      ('demo-archive-diff', 'demo-archive-diff', 'Old DIFF', 'Old desc', 'Danang', 2, 3, 10, 'published', 1, 1),
      ('demo-vku-job-fair', 'demo-vku-job-fair', 'VKU Job Fair old', 'Old desc', 'VKU', 2, 3, 10, 'published', 1, 1);
    INSERT INTO registrations (id, event_id, attendee_name, attendee_email, ticket_code, qr_token_hash, status, created_at, updated_at)
    VALUES ('browser-registered', 'demo-ai-2', 'Fixture Test', 'fixture@example.test', 'BROWSER001', 'browser-hash', 'confirmed', 1, 1);`);
  const now = Date.parse("2026-12-16T01:00:00+07:00");
  db.exec(demoSeedSql(now, false));
  const event = db.prepare(
    "SELECT deleted_at, image_url, title FROM events WHERE id = ?",
  );
  assert.equal(event.get("demo-ai-1").deleted_at, now);
  assert.equal(event.get("demo-ai-2").deleted_at, null);
  assert.equal(event.get("demo-archive-diff").deleted_at, now);
  assert.ok(event.get("demo-vku-job-fair").image_url.startsWith("https://"));
  assert.ok(!event.get("demo-vku-job-fair").title.startsWith("[Demo]"));
});
