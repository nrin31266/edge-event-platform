import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const archive = JSON.parse(
  readFileSync(
    new URL("./fixtures/demo-event-archive.json", import.meta.url),
    "utf8",
  ),
);
const hour = 3_600_000;
const day = hour * 24;
const vku = "VKU, Đà Nẵng";
const demoNotice = "Sự kiện mô phỏng dành cho buổi trình diễn Edge Event.";
const localTime = (date, clock) => Date.parse(`${date}T${clock}:00+07:00`);

const retiredIds = [
  ...[
    "ai",
    "web",
    "career",
    "maker",
    "community",
    "culture",
    "innovation",
  ].flatMap((program) =>
    Array.from({ length: 6 }, (_, index) => `demo-${program}-${index + 1}`),
  ),
  ...[
    "danaff",
    "ddc",
    "dhoi",
    "education",
    "etc",
    "folk-culture",
    "graduation",
    "isep",
    "mid-autumn",
    "orientation",
    "school-opening",
    "vietnam-korea",
  ].map((key) => `demo-archive-${key}`),
];

const attendeeNames = [
  "Nguyễn Thị Phương Thảo",
  "Trần Minh Quân",
  "Lê Ngọc Anh",
  "Phạm Hoàng Nam",
  "Võ Thị Thu Hà",
  "Đặng Khánh Linh",
  "Hồ Gia Huy",
  "Nguyễn Bảo Ngọc",
];

const literal = (value) =>
  value === null
    ? "NULL"
    : typeof value === "number"
      ? String(value)
      : `'${value.replaceAll("'", "''")}'`;
const row = (values) => `(${values.map(literal).join(", ")})`;
const hash = (value) => createHash("sha256").update(value).digest("hex");

const untouchedFixture = `events.created_by IS NULL AND events.created_at = events.updated_at
    AND events.id = events.slug AND events.deleted_at IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM registrations WHERE event_id = events.id AND id NOT GLOB 'demo-reg-*'
    )
    AND NOT EXISTS (
      SELECT 1 FROM checkin_logs WHERE event_id = events.id AND id NOT GLOB 'demo-scan-*'
    )`;
const fixtureDescription = `(instr(events.description, ${literal(demoNotice)}) = 1
    OR instr(events.description, 'Tư liệu sự kiện dùng trong bản demo.') = 1)`;

export function demoSeedSql(now = Date.now(), local = false) {
  const events = [];
  const registrations = [];
  const countedEvents = [];

  function addEvent({
    key,
    title,
    location,
    start,
    end,
    capacity,
    status = "published",
    attendance = 0,
    description = demoNotice,
    imageUrl = null,
  }) {
    const id = `demo-${key}`;
    events.push(
      row([
        id,
        title,
        id,
        description,
        imageUrl,
        location,
        start,
        end,
        capacity,
        0,
        status,
        now,
        now,
      ]),
    );
    if (attendance === 0) return;
    countedEvents.push(id);
    for (let index = 1; index <= attendance; index++) {
      const registrationId = `demo-reg-${key}-${index}`;
      const checkedIn = start < now && index % 4 !== 0;
      const checkedInAt = checkedIn
        ? Math.min(start + index * 3 * 60_000, now)
        : null;
      const createdAt = Math.min(start, now) - ((index % 9) + 1) * day;
      registrations.push(
        row([
          registrationId,
          id,
          `${attendeeNames[(index - 1) % attendeeNames.length]} · Demo ${index}`,
          `${key}.${index}@example.test`,
          `DEMO-${key.toUpperCase()}-${index}`,
          hash(`seed-only:${registrationId}`),
          checkedIn ? "checked_in" : "confirmed",
          checkedInAt,
          createdAt,
          checkedInAt ?? createdAt,
        ]),
      );
    }
  }

  for (const event of archive) {
    const publicSchedule = event.endDate >= "2026-12-12";
    const notice = publicSchedule
      ? "Lịch tham khảo từ ban tổ chức. Vé phát hành trong Edge Event chỉ dùng để diễn tập."
      : "Tư liệu sự kiện dùng trong bản demo.";
    const timeNote = event.startClock
      ? ""
      : " Khung giờ hiển thị là mốc minh họa. Xem nguồn để biết giờ tổ chức.";
    addEvent({
      key: `archive-${event.key}`,
      title: publicSchedule ? `[Demo] ${event.title}` : event.title,
      location: event.location,
      start: localTime(event.date, event.startClock ?? "00:00"),
      end: localTime(event.endDate, event.endClock ?? "23:59"),
      capacity: 100,
      imageUrl: event.imageUrl,
      description: `${notice}${timeNote} Sức chứa trên trang là thông số demo.

Ảnh: ${event.imageCredit}.

Nguồn: ${event.source}`,
    });
  }

  const cover = (key) => archive.find((event) => event.key === key);
  addEvent({
    key: "vku-open-day",
    title: "[Demo] Ngày hội trải nghiệm công nghệ VKU",
    location: vku,
    start: localTime("2026-12-14", "08:00"),
    end: localTime("2026-12-16", "19:00"),
    capacity: 200,
    imageUrl: cover("bwd").imageUrl,
    description: `${demoNotice} Dùng phiên thực hành này để đăng ký, mở vé QR và check-in thử.

Ảnh minh họa: Chung kết Best Web Design 2026 của VKU.

Nguồn: ${cover("bwd").source}`,
  });
  addEvent({
    key: "vku-full",
    title: "[Demo] Workshop thiết kế vi mạch đã kín chỗ",
    location: vku,
    start: localTime("2026-12-16", "14:00"),
    end: localTime("2026-12-16", "16:00"),
    capacity: 12,
    attendance: 12,
    imageUrl: cover("vedc-final").imageUrl,
    description: `${demoNotice}

Ảnh minh họa: Chung kết Thiết kế Điện tử Việt Nam 2026.

Nguồn: ${cover("vedc-final").source}`,
  });
  addEvent({
    key: "vku-one-seat",
    title: "[Demo] Hướng dẫn làm đồ án · Một suất",
    location: vku,
    start: localTime("2026-12-18", "10:00"),
    end: localTime("2026-12-18", "11:00"),
    capacity: 1,
    description: null,
  });
  addEvent({
    key: "vku-draft",
    title: "[Demo] Hội thảo khởi nghiệp sinh viên",
    location: vku,
    start: localTime("2026-12-20", "09:00"),
    end: localTime("2026-12-20", "11:00"),
    capacity: 100,
    status: "draft",
  });
  addEvent({
    key: "vku-cancelled",
    title: "[Demo] Giao lưu câu lạc bộ",
    location: vku,
    start: localTime("2026-12-08", "09:00"),
    end: localTime("2026-12-08", "10:00"),
    capacity: 60,
    status: "cancelled",
  });
  addEvent({
    key: "vku-completed",
    title: "[Demo] Trưng bày đồ án công nghệ",
    location: vku,
    start: localTime("2026-12-09", "08:00"),
    end: localTime("2026-12-09", "12:00"),
    capacity: 120,
    status: "completed",
    attendance: 52,
  });

  const registrationInserts = [];
  for (let index = 0; index < registrations.length; index += 100) {
    registrationInserts.push(`INSERT INTO registrations
      (id, event_id, attendee_name, attendee_email, ticket_code, qr_token_hash, status, checked_in_at, created_at, updated_at)
      VALUES ${registrations.slice(index, index + 100).join(",\n")} ON CONFLICT(id) DO NOTHING;`);
  }
  return [
    `INSERT INTO events
      (id, title, slug, description, image_url, location, start_time, end_time, max_capacity, current_registrations, status, created_at, updated_at)
      VALUES ${events.join(",\n")}
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title, image_url = excluded.image_url,
        description = excluded.description, start_time = excluded.start_time, end_time = excluded.end_time
      WHERE ${untouchedFixture} AND events.image_url IS NULL AND events.status = excluded.status
        AND (events.start_time != excluded.start_time OR events.end_time != excluded.end_time OR excluded.image_url IS NOT NULL)
        AND (${fixtureDescription} OR (events.id = 'demo-vku-one-seat' AND events.description IS NULL))
        AND events.id NOT IN ('demo-vku-completed', 'demo-vku-cancelled');
    `,
    `UPDATE events SET deleted_at = ${now}, updated_at = ${now}
      WHERE id IN (${retiredIds.map(literal).join(", ")})
        AND ${untouchedFixture} AND ${fixtureDescription}
        AND image_url IS NULL AND status = 'published'
        AND NOT EXISTS (SELECT 1 FROM event_staff WHERE event_id = events.id);`,
    ...registrationInserts,
    `WITH demo_totals AS (
      SELECT event_id, count(*) AS total FROM registrations
      WHERE status != 'cancelled' AND event_id IN (${countedEvents.map(literal).join(", ")})
      GROUP BY event_id
    )
    UPDATE events SET current_registrations = demo_totals.total
    FROM demo_totals
    WHERE events.id = demo_totals.event_id AND events.current_registrations != demo_totals.total;`,
    `INSERT INTO checkin_logs (id, event_id, registration_id, scanned_hash, staff_id, scan_result, scanned_at)
    SELECT 'demo-scan-' || r.id, r.event_id, r.id, r.qr_token_hash, scanner.id, 'success', r.checked_in_at
    FROM registrations AS r
    CROSS JOIN (SELECT id FROM users WHERE role = 'staff' ORDER BY id LIMIT 1) AS scanner
    WHERE r.id GLOB 'demo-reg-*' AND r.status = 'checked_in'
      AND r.event_id IN (${countedEvents.map(literal).join(", ")})
    ON CONFLICT(id) DO NOTHING;`,
    ...(local
      ? [
          `INSERT INTO event_staff (event_id, staff_id, assigned_at)
      SELECT events.id, users.id, ${now} FROM events JOIN users
      WHERE events.id IN ('demo-vku-open-day', 'demo-vku-one-seat')
        AND users.id = 'usr_staff_01' AND users.role = 'staff'
      ON CONFLICT(event_id, staff_id) DO NOTHING;`,
        ]
      : []),
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stdout.write(
    demoSeedSql(Date.now(), process.argv.includes("--local-grants")),
  );
}
