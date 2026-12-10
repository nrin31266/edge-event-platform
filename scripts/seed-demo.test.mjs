import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { demoSeedSql } from "./seed-demo.mjs";

test("demo seed is repeatable and preserves edits, existing records and auth", () => {
  const db = new DatabaseSync(":memory:");
  for (const name of readdirSync("drizzle").filter((name) =>
    name.endsWith(".sql"),
  )) {
    db.exec(readFileSync(`drizzle/${name}`, "utf8"));
  }
  db.exec(readFileSync("scripts/fixtures/local-d1-seed.sql", "utf8"));
  const seed = demoSeedSql(Date.parse("2026-12-10T04:00:00Z"));
  db.exec(seed);
  const count = (table) =>
    db.prepare(`SELECT count(*) AS count FROM ${table}`).get().count;
  const counts = [count("events"), count("registrations"), count("users")];
  assert.equal(counts[0], 33);
  assert.ok(counts[1] > 500);
  assert.equal(counts[2], 2);
  assert.equal(
    count("checkin_logs"),
    db
      .prepare(
        "SELECT count(*) AS count FROM registrations WHERE status = 'checked_in'",
      )
      .get().count,
  );
  assert.ok(count("checkin_logs") > 0);
  const event = db.prepare(
    "SELECT * FROM events WHERE id = 'demo-vku-open-day'",
  );
  assert.ok(event.get().current_registrations > 0);
  assert.ok(event.get().current_registrations < event.get().max_capacity);
  assert.equal(event.get().start_time, Date.parse("2026-12-14T08:00:00+07:00"));
  assert.equal(event.get().end_time, Date.parse("2026-12-16T19:00:00+07:00"));
  const archive = db
    .prepare(
      "SELECT description, image_url FROM events WHERE id LIKE 'demo-archive-%'",
    )
    .all();
  assert.equal(archive.length, 22);
  assert.ok(
    archive.every(
      ({ description, image_url }) =>
        description.includes("Nguồn: https://") &&
        image_url?.startsWith("https://"),
    ),
  );
  assert.equal(new Set(archive.map(({ image_url }) => image_url)).size, 22);
  assert.equal(
    db
      .prepare(
        "SELECT count(*) AS count FROM events WHERE status = 'published' AND deleted_at IS NULL AND current_registrations = 0",
      )
      .get().count,
    0,
  );
  assert.deepEqual(
    db
      .prepare(
        "SELECT max_capacity AS capacity, current_registrations AS booked FROM events WHERE id = 'demo-vku-one-seat'",
      )
      .get(),
    Object.assign(Object.create(null), { capacity: 2, booked: 1 }),
  );
  assert.equal(count("event_staff"), 2);

  db.exec(
    "UPDATE events SET title = 'Edited locally', updated_at = updated_at + 1 WHERE id = 'demo-vku-open-day'",
  );
  db.exec(
    "UPDATE registrations SET status = 'cancelled' WHERE id = 'demo-reg-vku-full-1'",
  );
  db.exec(
    "UPDATE events SET current_registrations = current_registrations - 1 WHERE id = 'demo-vku-full'",
  );
  const beforeReseed = db.prepare("SELECT total_changes() AS count").get();
  db.exec(demoSeedSql(Date.parse("2026-12-11T04:00:00Z")));
  assert.deepEqual(
    db.prepare("SELECT total_changes() AS count").get(),
    beforeReseed,
  );
  assert.deepEqual(
    [count("events"), count("registrations"), count("users")],
    counts,
  );
  assert.equal(event.get().title, "Edited locally");
  assert.equal(
    db
      .prepare(
        "SELECT status FROM registrations WHERE id = 'demo-reg-vku-full-1'",
      )
      .get().status,
    "cancelled",
  );
  assert.equal(
    db
      .prepare(
        "SELECT current_registrations FROM events WHERE id = 'demo-vku-full'",
      )
      .get().current_registrations,
    11,
  );
  assert.equal(
    db.prepare("SELECT title FROM events WHERE id = 'evt_cloud_2026'").get()
      .title,
    "Cloud Computing Summit 2026",
  );

  db.exec(
    `UPDATE registrations SET status = 'cancelled' WHERE event_id = 'demo-vku-full';`,
  );
  db.exec(seed);
  assert.equal(
    db
      .prepare(
        "SELECT current_registrations FROM events WHERE id = 'demo-vku-full'",
      )
      .get().current_registrations,
    0,
  );
});

test("updates unchanged covers and retires only unused rows of the previous demo set", () => {
  const db = new DatabaseSync(":memory:");
  for (const name of readdirSync("drizzle").filter((name) =>
    name.endsWith(".sql"),
  )) {
    db.exec(readFileSync(`drizzle/${name}`, "utf8"));
  }
  db.exec(`INSERT INTO events (id, slug, title, description, location, start_time, end_time, max_capacity, status, created_at, updated_at)
    VALUES
      ('demo-ai-1', 'demo-ai-1', 'Fixture', 'Sự kiện mô phỏng dành cho buổi trình diễn Edge Event.', 'VKU', 2, 3, 10, 'published', 1, 1),
      ('demo-ai-2', 'demo-ai-2', 'Edited fixture', 'Sự kiện mô phỏng dành cho buổi trình diễn Edge Event.', 'VKU', 2, 3, 10, 'published', 1, 2),
      ('demo-ai-3', 'demo-ai-3', 'Used fixture', 'Sự kiện mô phỏng dành cho buổi trình diễn Edge Event.', 'VKU', 2, 3, 10, 'published', 1, 1),
      ('demo-archive-olp', 'demo-archive-olp', 'OLP', 'Tư liệu sự kiện dùng trong bản demo.', 'VKU', 2, 3, 10, 'published', 1, 1),
      ('evt_dcff2f18', 'tech-innovation-day', 'Tech Innovation Day', NULL, 'VKU', 2, 3, 3, 'published', 1, 1),
      ('demo-vku-one-seat', 'demo-vku-one-seat', 'Một suất', NULL, 'VKU', 2, 3, 1, 'published', 1, 1);
    INSERT INTO registrations (id, event_id, attendee_name, attendee_email, ticket_code, qr_token_hash, status, created_at, updated_at)
    VALUES ('browser-registered', 'demo-ai-3', 'Fixture Test', 'fixture@example.test', 'BROWSER001', 'browser-hash', 'confirmed', 1, 1);`);
  const now = Date.parse("2026-12-10T04:00:00Z");
  db.exec(demoSeedSql(now));
  const event = db.prepare(
    "SELECT deleted_at, image_url FROM events WHERE id = ?",
  );
  assert.equal(event.get("demo-ai-1").deleted_at, now);
  assert.equal(event.get("demo-ai-2").deleted_at, null);
  assert.equal(event.get("demo-ai-3").deleted_at, null);
  assert.ok(event.get("demo-archive-olp").image_url.startsWith("https://"));
  assert.equal(
    db
      .prepare(
        "SELECT current_registrations FROM events WHERE id = 'evt_dcff2f18'",
      )
      .get().current_registrations,
    2,
  );
  assert.equal(
    db
      .prepare("SELECT max_capacity FROM events WHERE id = 'demo-vku-one-seat'")
      .get().max_capacity,
    2,
  );
  assert.equal(
    db
      .prepare(
        "SELECT count(*) AS count FROM registrations WHERE id = 'browser-registered'",
      )
      .get().count,
    1,
  );
});
