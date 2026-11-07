import { env, exports } from "cloudflare:workers";
import { beforeEach, expect, it } from "vitest";
import { createAdminEventsApi } from "../../src/react-app/features/admin/events/api";

beforeEach(async () => {
  const testEnv = env as Env & { TEST_SEED: string[] };
  await env.DB.batch(testEnv.TEST_SEED.map((query) => env.DB.prepare(query)));
});
async function client(email = "admin@example.com") {
  const login = await exports.default.fetch(
    "http://localhost:5173/api/auth/sign-in/email",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:5173",
      },
      body: JSON.stringify({ email, password: "LocalDemo!2026" }),
    },
  );
  expect(login.status).toBe(200);
  const cookie = login.headers.get("Set-Cookie")?.split(";")[0];
  if (!cookie) throw new Error("Missing test session");
  return createAdminEventsApi((path, init) => {
    const headers = new Headers(init?.headers);
    headers.set("Cookie", cookie);
    return exports.default.fetch(
      new Request(new URL(String(path), "http://localhost:5173"), {
        ...init,
        headers,
      }),
    );
  });
}

it("reads actual zero metrics from an existing empty event and handles 404", async () => {
  const api = await client();
  const event = (await api.list(1, "all")).events.find(
    (event) => event.id === "evt_cloud_2026",
  );
  expect(event).toBeDefined();
  if (!event) throw new Error("Missing isolated fixture event");
  expect(await api.analytics(event.id)).toEqual({
    event: {
      id: event.id,
      title: event.title,
      slug: event.slug,
      status: event.status,
    },
    summary: {
      totalCapacity: event.maxCapacity,
      totalRegistrations: 0,
      totalCheckedIn: 0,
      totalFailedScans: 0,
      attendanceRate: 0,
      occupancyRate: 0,
    },
    timeSeries: [],
    scanResults: [],
  });
  await expect(api.analytics("missing")).rejects.toMatchObject({ status: 404 });
});
it("parses real registration, check-in and failed-scan aggregates with 15-minute slots", async () => {
  const api = await client();
  const id = "evt_analytics_test";
  const time = Date.UTC(2026, 10, 20, 1, 17);
  // Ephemeral test DB only; no local seeding, browser account or real email.
  await env.DB.prepare(
    "INSERT INTO events (id,title,slug,location,start_time,end_time,max_capacity,current_registrations,status,created_at,updated_at) VALUES (?,'Analytics test','analytics-test','Hall A',1,9999999999999,10,3,'published',1,1)",
  )
    .bind(id)
    .run();
  for (const [index, status] of [
    "checked_in",
    "checked_in",
    "confirmed",
  ].entries()) {
    await env.DB.prepare(
      "INSERT INTO registrations (id,event_id,attendee_name,attendee_email,ticket_code,qr_token_hash,status,checked_in_at,created_at,updated_at) VALUES (?,?,'Test Attendee',?,?,?,?,?,1,1)",
    )
      .bind(
        `reg_analytics_${index}`,
        id,
        `analytics${index}@example.test`,
        `EVT-ANALYTICS-${index}`,
        `hash-analytics-${index}`,
        status,
        status === "checked_in" ? time : null,
      )
      .run();
  }
  for (const [index, result] of [
    "success",
    "success",
    "already_used",
    "invalid_token",
    "event_mismatch",
  ].entries()) {
    await env.DB.prepare(
      "INSERT INTO checkin_logs (id,event_id,scanned_hash,staff_id,scan_result,scanned_at) VALUES (?,?,'test-hash','usr_staff_01',?,?)",
    )
      .bind(`log_analytics_${index}`, id, result, time)
      .run();
  }
  const data = await api.analytics(id);
  expect(data.summary).toEqual({
    totalCapacity: 10,
    totalRegistrations: 3,
    totalCheckedIn: 2,
    totalFailedScans: 3,
    attendanceRate: 66.7,
    occupancyRate: 30,
  });
  expect(data.timeSeries).toEqual([
    {
      timeSlot: Date.UTC(2026, 10, 20, 1, 15),
      formattedTime: "08:15",
      count: 2,
    },
  ]);
  expect(data.scanResults).toEqual(
    expect.arrayContaining([
      { result: "success", count: 2 },
      { result: "already_used", count: 1 },
      { result: "invalid_token", count: 1 },
      { result: "event_mismatch", count: 1 },
    ]),
  );
});
it("denies Staff and rejects an expired Admin session", async () => {
  await expect(
    (await client("staff@example.com")).analytics("evt_cloud_2026"),
  ).rejects.toMatchObject({ status: 403 });
  const api = await client();
  await env.DB.prepare("UPDATE sessions SET expires_at = 0").run();
  await expect(api.analytics("evt_cloud_2026")).rejects.toMatchObject({
    status: 401,
  });
});

it("keeps cancelled tickets out of occupancy and orders slots across Vietnam midnight", async () => {
  const api = await client();
  const id = "evt_analytics_overnight";
  const times = [Date.UTC(2026, 10, 20, 16, 59), Date.UTC(2026, 10, 20, 17, 1)];
  await env.DB.prepare(
    "INSERT INTO events (id,title,slug,location,start_time,end_time,max_capacity,current_registrations,status,created_at,updated_at) VALUES (?,'Overnight','analytics-overnight','Hall A',?,?,10,2,'completed',1,1)",
  )
    .bind(id, times[0] - 3600000, times[1] + 3600000)
    .run();
  for (const [index, status] of [
    "checked_in",
    "checked_in",
    "cancelled",
  ].entries()) {
    await env.DB.prepare(
      "INSERT INTO registrations (id,event_id,attendee_name,attendee_email,ticket_code,qr_token_hash,status,checked_in_at,created_at,updated_at) VALUES (?,?,'Demo',?,?,?,?,?,1,1)",
    )
      .bind(
        `${id}_${index}`,
        id,
        `overnight${index}@example.test`,
        `EVT-OVERNIGHT-${index}`,
        `hash-overnight-${index}`,
        status,
        times[index] ?? null,
      )
      .run();
  }
  for (const [index, time] of times.entries())
    await env.DB.prepare(
      "INSERT INTO checkin_logs (id,event_id,scanned_hash,staff_id,scan_result,scanned_at) VALUES (?,?,'demo-hash','usr_staff_01','success',?)",
    )
      .bind(`${id}_log_${index}`, id, time)
      .run();
  const data = await api.analytics(id);
  expect(data.summary).toMatchObject({
    totalRegistrations: 2,
    totalCheckedIn: 2,
    occupancyRate: 20,
    attendanceRate: 100,
  });
  expect(data.timeSeries).toEqual([
    {
      timeSlot: Date.UTC(2026, 10, 20, 16, 45),
      formattedTime: "23:45",
      count: 1,
    },
    {
      timeSlot: Date.UTC(2026, 10, 20, 17, 0),
      formattedTime: "00:00",
      count: 1,
    },
  ]);
});
