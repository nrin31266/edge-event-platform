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
const localTime = (date, clock) => Date.parse(`${date}T${clock}:00+07:00`);
const openGrantThreshold = localTime("2026-12-15", "00:00");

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
    "olp",
    "olpai",
    "icpc-camp",
    "vedc-final",
    "k-career",
    "tourism",
    "ai-pedagogy",
    "vedc-semi",
    "welcome-k26",
    "job-fair",
    "bwd",
    "koica",
    "diff",
    "hoi-an-heritage",
    "hoi-an-lantern",
    "ariyana-christmas",
    "four-points-christmas",
    "my-son-echoes",
    "han-river-christmas",
    "viettel-yfest",
    "an-hai-food",
    "new-year",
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
  "demo-vku-open-day",
  "demo-vku-full",
  "demo-vku-one-seat",
  "demo-vku-draft",
  "demo-vku-cancelled",
  "demo-vku-completed",
];

const surnames = [
  "Nguyễn",
  "Trần",
  "Lê",
  "Phạm",
  "Hoàng",
  "Huỳnh",
  "Phan",
  "Vũ",
  "Võ",
  "Đặng",
  "Bùi",
  "Đỗ",
  "Hồ",
  "Ngô",
  "Dương",
  "Lý",
];

const middleNames = [
  "Thị Phương",
  "Minh",
  "Ngọc",
  "Hoàng",
  "Thị Thu",
  "Khánh",
  "Gia",
  "Bảo",
  "Thanh",
  "Anh",
  "Quốc",
  "Thùy",
  "Đức",
  "Xuân",
  "Hữu",
];

const givenNames = [
  "Thảo",
  "Quân",
  "Anh",
  "Nam",
  "Hà",
  "Linh",
  "Huy",
  "Ngọc",
  "Tú",
  "Khang",
  "Vy",
  "Phúc",
  "Nhi",
  "Long",
  "Trang",
  "Tâm",
  "Duy",
  "Hiếu",
  "Uyên",
];

function studentName(eventIndex, slot) {
  const s = surnames[(eventIndex * 3 + slot) % surnames.length];
  const m = middleNames[(eventIndex * 5 + slot * 2) % middleNames.length];
  const g = givenNames[(eventIndex * 7 + slot * 3) % givenNames.length];
  return `${s} ${m} ${g}`;
}

function buildDescription(event) {
  const bullets = event.highlights.map((item) => `• ${item}`).join("\n");
  return [
    `🚀 ${event.summary}`,
    `✨ Điểm nổi bật:\n${bullets}`,
    `🎯 Đối tượng tham dự: ${event.audience}\n🎟️ Check-in: Xuất trình mã QR điện tử tại quầy đón tiếp để xác nhận tham dự nhanh chóng.`,
    "📌 Lưu ý: Thời gian tổ chức và số lượng vé là dữ liệu minh họa phục vụ buổi demo đồ án môn Điện toán đám mây (Cloud Computing), tham khảo từ sự kiện thực tế từng tổ chức.",
    `Nguồn: ${event.source}`,
  ].join("\n\n");
}

const literal = (value) =>
  value === null
    ? "NULL"
    : typeof value === "number"
      ? String(value)
      : `'${value.replaceAll("'", "''")}'`;
const row = (values) => `(${values.map(literal).join(", ")})`;

const untouchedFixture = `events.created_by IS NULL AND events.created_at = events.updated_at
    AND events.id = events.slug AND events.deleted_at IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM registrations WHERE event_id = events.id AND id NOT GLOB 'demo-reg-*'
    )
    AND NOT EXISTS (
      SELECT 1 FROM checkin_logs WHERE event_id = events.id AND id NOT GLOB 'demo-scan-*'
    )`;

export function demoSeedSql(now = Date.now(), options = false) {
  const { local, reset } =
    typeof options === "boolean"
      ? { local: options, reset: false }
      : { local: Boolean(options?.local), reset: Boolean(options?.reset) };

  const events = [];
  const registrationPlans = [];

  for (const [eventIndex, event] of archive.entries()) {
    const id = `demo-${event.key}`;
    const start = localTime(event.date, event.startClock ?? "08:00");
    const end = localTime(event.endDate, event.endClock ?? "17:00");
    const status = event.status ?? "published";
    const attendance = event.attendance ?? 0;
    const reserve = event.reserve ?? 1;

    events.push(
      row([
        id,
        event.title,
        id,
        buildDescription(event),
        event.imageUrl ?? null,
        event.location,
        start,
        end,
        event.capacity,
        0,
        status,
        now,
        now,
      ]),
    );
    if (attendance > 0 && (status === "published" || status === "completed")) {
      registrationPlans.push({
        id,
        key: event.key,
        eventIndex,
        attendance,
        reserve,
      });
    }
  }

  const countedEvents = registrationPlans
    .map(({ id }) => literal(id))
    .join(", ");
  const registrationInserts = registrationPlans.map(
    ({ id, key, eventIndex, attendance, reserve }) => {
      const candidates = Array.from({ length: attendance }, (_, index) => {
        const slot = index + 1;
        const registrationId = `demo-reg-${key}-${slot}`;
        return row([
          slot,
          registrationId,
          studentName(eventIndex, slot),
          `${key}.${slot}@example.test`,
          `DEMO-${key.toUpperCase()}-${slot}`,
        ]);
      });
      const eventId = literal(id);
      return `WITH candidates (slot, id, name, email, ticket_code) AS (
      VALUES ${candidates.join(",\n")}
    ), available AS (
      SELECT e.id AS event_id, c.*,
        MIN(e.start_time, ${now}) - (c.slot % 9 + 1) * ${day} AS created_at,
        CASE WHEN e.start_time < ${now} AND c.slot % 4 != 0
          THEN MIN(e.start_time + c.slot * 180000, e.end_time, ${now})
        END AS checked_in_at
      FROM candidates c JOIN events e ON e.id = ${eventId}
      WHERE e.deleted_at IS NULL AND e.status IN ('published', 'completed')
        AND NOT EXISTS (SELECT 1 FROM registrations WHERE id = c.id)
        AND NOT EXISTS (
          SELECT 1 FROM registrations
          WHERE event_id = e.id AND attendee_email = c.email AND status != 'cancelled'
        )
      ORDER BY c.slot
      LIMIT (
        SELECT COALESCE(MAX(0, e.max_capacity - ${reserve} - COUNT(r.id)), 0)
        FROM events e LEFT JOIN registrations r ON r.event_id = e.id AND r.status != 'cancelled'
        WHERE e.id = ${eventId}
      )
    )
    INSERT INTO registrations
      (id, event_id, attendee_name, attendee_email, ticket_code, qr_token_hash, status, checked_in_at, created_at, updated_at)
    SELECT id, event_id, name, email, ticket_code, lower(hex(randomblob(32))),
      CASE WHEN checked_in_at IS NULL THEN 'confirmed' ELSE 'checked_in' END,
      checked_in_at, created_at, COALESCE(checked_in_at, created_at)
    FROM available WHERE true ON CONFLICT DO NOTHING;`;
    },
  );

  const resetStatements = reset
    ? [
        "DELETE FROM checkin_logs;",
        "DELETE FROM registrations;",
        "DELETE FROM event_staff;",
        "DELETE FROM events;",
      ]
    : [
        `UPDATE events SET deleted_at = ${now}, updated_at = ${now}
      WHERE id IN (${retiredIds.map(literal).join(", ")})
        AND ${untouchedFixture}
        AND NOT EXISTS (SELECT 1 FROM event_staff WHERE event_id = events.id);`,
      ];

  return [
    ...resetStatements,
    `INSERT INTO events
      (id, title, slug, description, image_url, location, start_time, end_time, max_capacity, current_registrations, status, created_at, updated_at)
      VALUES ${events.join(",\n")}
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        description = excluded.description,
        image_url = excluded.image_url,
        location = excluded.location,
        start_time = excluded.start_time,
        end_time = excluded.end_time,
        max_capacity = excluded.max_capacity
      WHERE ${untouchedFixture} AND events.status = excluded.status
        AND (
          events.title != excluded.title
          OR COALESCE(events.description, '') != COALESCE(excluded.description, '')
          OR COALESCE(events.image_url, '') != COALESCE(excluded.image_url, '')
          OR events.location != excluded.location
          OR events.start_time != excluded.start_time
          OR events.end_time != excluded.end_time
          OR events.max_capacity != excluded.max_capacity
        );`,
    ...registrationInserts,
    ...(countedEvents
      ? [
          `WITH demo_totals AS (
      SELECT e.id AS event_id, count(r.id) AS total FROM events e
      LEFT JOIN registrations r ON r.event_id = e.id AND r.status != 'cancelled'
      WHERE e.id IN (${countedEvents}) AND e.deleted_at IS NULL
      GROUP BY e.id
    )
    UPDATE events SET current_registrations = demo_totals.total
    FROM demo_totals
    WHERE events.id = demo_totals.event_id AND events.current_registrations != demo_totals.total;`,
          `INSERT INTO checkin_logs (id, event_id, registration_id, scanned_hash, staff_id, scan_result, scanned_at)
    SELECT 'demo-scan-' || r.id, r.event_id, r.id, r.qr_token_hash, scanner.id, 'success', r.checked_in_at
    FROM registrations AS r
    CROSS JOIN (SELECT id FROM users WHERE role = 'staff' ORDER BY id LIMIT 1) AS scanner
    WHERE r.id GLOB 'demo-reg-*' AND r.status = 'checked_in'
      AND r.event_id IN (${countedEvents})
    ON CONFLICT(id) DO NOTHING;`,
        ]
      : []),
    ...(local
      ? [
          `INSERT INTO event_staff (event_id, staff_id, assigned_at)
      SELECT events.id, users.id, ${now} FROM events JOIN users
      WHERE events.deleted_at IS NULL
        AND events.status = 'published'
        AND events.end_time >= ${openGrantThreshold}
        AND users.id = 'usr_staff_01' AND users.role = 'staff'
      ON CONFLICT(event_id, staff_id) DO NOTHING;`,
        ]
      : []),
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stdout.write(
    demoSeedSql(Date.now(), {
      local: process.argv.includes("--local-grants"),
      reset: process.argv.includes("--reset"),
    }),
  );
}
