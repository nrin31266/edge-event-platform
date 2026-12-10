import { env, exports } from "cloudflare:workers";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { sha256Hex } from "../../src/worker/utils/crypto";

const prefix = `workspace_${crypto.randomUUID()}`;
const ids: string[] = [];
let adminToken = "";
let staffToken = "";
let staffId = "";
let otherStaff = "";

async function user(role: "admin" | "staff") {
  const id = `${prefix}_${ids.length}`;
  ids.push(id);
  const token = crypto.randomUUID();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO users (id,name,email,role,created_at,updated_at) VALUES (?,?,?,?,?,?)",
    ).bind(id, role, `${id}@example.test`, role, now, now),
    env.DB.prepare(
      "INSERT INTO sessions (id,user_id,token,expires_at,created_at,updated_at) VALUES (?,?,?,?,?,?)",
    ).bind(`ses_${id}`, id, token, now + 3600000, now, now),
  ]);
  return { id, token };
}
async function call(
  path: string,
  token = adminToken,
  method = "GET",
  body?: object,
) {
  return exports.default.fetch(`https://example.test/api${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
async function create(overrides: object = {}) {
  const response = await call("/admin/events", adminToken, "POST", {
    title: "Đêm hội Điện toán",
    location: "Hội trường A",
    startTime: Date.now() + 60000,
    endTime: Date.now() + 3600000,
    maxCapacity: 20,
    ...overrides,
  });
  expect(response.status).toBe(201);
  return response.json() as Promise<{
    id: string;
    slug: string;
    imageUrl: string | null;
  }>;
}

it("creates a published event atomically and makes it immediately available to the public", async () => {
  const event = await create({ status: "published" });
  const saved = await env.DB.prepare(
    "SELECT status, current_registrations FROM events WHERE id = ?",
  )
    .bind(event.id)
    .first();
  expect(saved).toMatchObject({
    status: "published",
    current_registrations: 0,
  });
  const response = await call(`/events/${event.slug}`, "");
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    id: event.id,
    remainingSpots: 20,
  });
});

it("soft deletes an event, preserves its history, filters it separately and blocks new activity", async () => {
  const event = await create({ status: "published" });
  await call(`/admin/events/${event.id}/staff`, adminToken, "POST", {
    staffId,
  });
  const rawToken = `tkn_${crypto.randomUUID()}`;
  const hash = await sha256Hex(rawToken);
  const registrationId = `${prefix}_deleted_registration`;
  await env.DB.prepare(
    "INSERT INTO registrations (id,event_id,attendee_name,attendee_email,ticket_code,qr_token_hash,status,created_at,updated_at) VALUES (?,?,?,?,?,?,'confirmed',1,1)",
  )
    .bind(
      registrationId,
      event.id,
      "Test attendee",
      `${prefix}@example.test`,
      `${prefix}_ticket`,
      hash,
    )
    .run();
  await env.DB.prepare("UPDATE events SET current_registrations=1 WHERE id=?")
    .bind(event.id)
    .run();
  expect((await call(`/admin/events/${event.id}`, "", "DELETE")).status).toBe(
    401,
  );
  expect(
    (await call(`/admin/events/${event.id}`, staffToken, "DELETE")).status,
  ).toBe(403);
  const response = await call(
    `/admin/events/${event.id}`,
    adminToken,
    "DELETE",
  );
  expect(response.status).toBe(200);
  const deleted = (await response.json()) as {
    deletedAt: number;
    status: string;
  };
  expect(deleted.deletedAt).toBeGreaterThan(0);
  expect(deleted.status).toBe("published");
  expect((await call(`/events/${event.slug}`, "")).status).toBe(404);
  for (const path of [
    "/admin/events",
    "/admin/events?status=published",
    "/events",
    "/staff/events",
  ]) {
    const list = (await (await call(path)).json()) as {
      events: { id: string }[];
    };
    expect(
      list.events.some((row) => row.id === event.id),
      path,
    ).toBe(false);
  }
  const removed = (await (
    await call("/admin/events?status=deleted")
  ).json()) as { events: { id: string }[] };
  expect(removed.events.map((row) => row.id)).toContain(event.id);
  expect(
    (
      await call(`/admin/events/${event.id}`, adminToken, "PATCH", {
        title: "Cannot edit",
      })
    ).status,
  ).toBe(409);
  expect(
    (
      await call(`/admin/events/${event.id}/staff`, adminToken, "POST", {
        staffId: otherStaff,
      })
    ).status,
  ).toBe(409);
  expect(
    (
      await call(
        `/admin/events/${event.id}/staff/${staffId}`,
        adminToken,
        "DELETE",
      )
    ).status,
  ).toBe(409);
  const roster = await (await call(`/admin/events/${event.id}/staff`)).json();
  expect(roster).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: staffId })]),
  );
  expect((await call(`/admin/events/${event.id}/analytics`)).status).toBe(200);
  expect(
    (await call(`/admin/events/missing_${prefix}`, adminToken, "DELETE"))
      .status,
  ).toBe(404);
  expect((await call(`/staff/events/${event.id}`, staffToken)).status).toBe(
    404,
  );
  expect(
    (
      await call(`/events/${event.id}/register`, "", "POST", {
        attendeeName: "New visitor",
        attendeeEmail: "new@example.test",
      })
    ).status,
  ).toBe(404);
  expect(
    (
      await call("/check-in", staffToken, "POST", {
        eventId: event.id,
        rawToken,
      })
    ).status,
  ).toBe(404);
  const registrations = (await (
    await call(`/admin/events/${event.id}/registrations`)
  ).json()) as { registrations: { id: string }[] };
  expect(registrations.registrations.map((row) => row.id)).toContain(
    registrationId,
  );
  const ticket = await (
    await call(`/tickets/${prefix}_ticket?token=${rawToken}`, "")
  ).json();
  expect(ticket).toMatchObject({
    status: "confirmed",
    event: { deletedAt: deleted.deletedAt },
  });
  const repeat = await (
    await call(`/admin/events/${event.id}`, adminToken, "DELETE")
  ).json();
  expect(repeat).toMatchObject({ deletedAt: deleted.deletedAt });
});
it("does not report a removed assignment if deletion wins the concurrent write", async () => {
  const event = await create();
  await call(`/admin/events/${event.id}/staff`, adminToken, "POST", {
    staffId,
  });
  const prepare = env.DB.prepare.bind(env.DB);
  vi.spyOn(env.DB, "prepare").mockImplementation((query) => {
    if (query.includes("DELETE FROM event_staff")) {
      const statement = prepare(query);
      const bind = statement.bind.bind(statement);
      vi.spyOn(statement, "bind").mockImplementation((...values) => {
        const bound = bind(...values);
        const run = bound.run.bind(bound);
        vi.spyOn(bound, "run").mockImplementation(async () => {
          await prepare("UPDATE events SET deleted_at=1 WHERE id=?")
            .bind(event.id)
            .run();
          return run();
        });
        return bound;
      });
      return statement;
    }
    return prepare(query);
  });
  const batch = env.DB.batch.bind(env.DB);
  vi.spyOn(env.DB, "batch").mockImplementationOnce(async (statements) => {
    await prepare("UPDATE events SET deleted_at=1 WHERE id=?")
      .bind(event.id)
      .run();
    return batch(statements);
  });
  const response = await call(
    `/admin/events/${event.id}/staff/${staffId}`,
    adminToken,
    "DELETE",
  );
  expect(response.status).toBe(409);
  expect(
    await prepare(
      "SELECT COUNT(*) AS total FROM event_staff WHERE event_id=? AND staff_id=?",
    )
      .bind(event.id, staffId)
      .first(),
  ).toEqual({ total: 1 });
});

it("keeps assignment removal idempotent on active events and rejects missing events", async () => {
  const event = await create();
  const path = `/admin/events/${event.id}/staff/${staffId}`;
  expect((await call(path, adminToken, "DELETE")).status).toBe(204);
  expect((await call(path, adminToken, "DELETE")).status).toBe(204);
  expect(
    (
      await call(
        `/admin/events/missing_${prefix}/staff/${staffId}`,
        adminToken,
        "DELETE",
      )
    ).status,
  ).toBe(404);
});

it.each(["completed", "cancelled", "invalid"])(
  "rejects initial status %s without inserting an event",
  async (status) => {
    const response = await call("/admin/events", adminToken, "POST", {
      title: "Invalid initial status",
      location: "Hall A",
      startTime: Date.now() + 60000,
      endTime: Date.now() + 3600000,
      maxCapacity: 20,
      status,
    });
    expect(response.status).toBe(400);
    const saved = await env.DB.prepare(
      "SELECT COUNT(*) AS total FROM events WHERE created_by = (SELECT user_id FROM sessions WHERE token = ?)",
    )
      .bind(adminToken)
      .first();
    expect(saved?.total).toBe(0);
  },
);
beforeEach(async () => {
  adminToken = (await user("admin")).token;
  const staff = await user("staff");
  staffToken = staff.token;
  staffId = staff.id;
  otherStaff = (await user("staff")).id;
});
afterEach(async () => {
  vi.restoreAllMocks();
  await env.DB.prepare(
    "DELETE FROM checkin_logs WHERE event_id IN (SELECT id FROM events WHERE created_by LIKE ?)",
  )
    .bind(`${prefix}%`)
    .run();
  await env.DB.prepare(
    "DELETE FROM registrations WHERE event_id IN (SELECT id FROM events WHERE created_by LIKE ?)",
  )
    .bind(`${prefix}%`)
    .run();
  await env.DB.prepare("DELETE FROM events WHERE created_by LIKE ?")
    .bind(`${prefix}%`)
    .run();
  for (const id of ids.splice(0))
    await env.DB.prepare("DELETE FROM users WHERE id=?").bind(id).run();
});

it("keeps every Admin route group behind authentication and the Admin role", async () => {
  const endpoints = [
    ["GET", "/admin/dashboard"],
    ["GET", "/admin/events"],
    ["POST", "/admin/events"],
    ["GET", "/admin/events/missing"],
    ["PATCH", "/admin/events/missing"],
    ["GET", "/admin/events/missing/registrations"],
    ["GET", "/admin/events/missing/analytics"],
    ["GET", "/admin/events/missing/staff"],
    ["POST", "/admin/events/missing/staff"],
    ["DELETE", "/admin/events/missing/staff/missing"],
    ["GET", "/admin/staff"],
    ["POST", "/admin/staff"],
  ] as const;
  for (const [method, path] of endpoints) {
    const anonymous = await call(path, "", method);
    expect(anonymous.status, `${method} ${path}: anonymous`).toBe(401);
    expect(await anonymous.json()).toMatchObject({
      error: { code: "UNAUTHENTICATED" },
    });
    const staff = await call(path, staffToken, method);
    expect(staff.status, `${method} ${path}: Staff`).toBe(403);
    expect(await staff.json()).toMatchObject({ error: { code: "FORBIDDEN" } });
  }
});

it("generates a Vietnamese slug, preserves it on rename and roundtrips an optional cover", async () => {
  const event = await create({ imageUrl: "https://example.test/cover.jpg" });
  expect(event.slug).toMatch(/^dem-hoi-dien-toan-[a-z0-9]+$/);
  expect(event.imageUrl).toBe("https://example.test/cover.jpg");
  const renamed = await call(`/admin/events/${event.id}`, adminToken, "PATCH", {
    title: "Tên mới",
    imageUrl: null,
  });
  expect(await renamed.json()).toMatchObject({
    slug: event.slug,
    imageUrl: null,
  });
  const second = await create();
  expect(second.slug).not.toBe(event.slug);
  for (const imageUrl of [
    "!",
    "http://example.test/a",
    "javascript:alert(1)",
    "https://user:pass@example.test/a",
  ]) {
    expect(
      (
        await call("/admin/events", adminToken, "POST", {
          title: "Invalid image",
          location: "A",
          startTime: 1,
          endTime: 2,
          maxCapacity: 1,
          imageUrl,
        })
      ).status,
    ).toBe(400);
  }
});

it.each([false, true])(
  "retries generated-slug collisions with a bounded write count (exhausted: %s)",
  async (exhausted) => {
    await create({ slug: "collision-111111111111" });
    const nextId = crypto.randomUUID();
    const uuid = vi
      .spyOn(crypto, "randomUUID")
      .mockReturnValueOnce(nextId)
      .mockReturnValueOnce("11111111-1111-4111-8111-111111111111");
    if (exhausted) uuid.mockReturnValue("11111111-1111-4111-8111-111111111111");
    else uuid.mockReturnValue("22222222-2222-4222-8222-222222222222");
    const response = await call("/admin/events", adminToken, "POST", {
      title: "Collision",
      location: "A",
      startTime: 1,
      endTime: 2,
      maxCapacity: 1,
    });
    expect(response.status).toBe(exhausted ? 409 : 201);
    expect(uuid).toHaveBeenCalledTimes(exhausted ? 4 : 3);
    if (!exhausted)
      expect(await response.json()).toMatchObject({
        slug: "collision-222222222222",
      });
  },
);

it("does not consume a valid ticket when assignment is revoked just before the atomic batch", async () => {
  const event = await create();
  await call(`/admin/events/${event.id}`, adminToken, "PATCH", {
    status: "published",
  });
  await call(`/admin/events/${event.id}/staff`, adminToken, "POST", {
    staffId,
  });
  const rawToken = `tkn_${crypto.randomUUID()}`;
  const registrationId = `${prefix}_ticket`;
  await env.DB.prepare(
    "INSERT INTO registrations (id,event_id,attendee_name,attendee_email,ticket_code,qr_token_hash,status,created_at,updated_at) VALUES (?,?,?,?,?,?,'confirmed',?,?)",
  )
    .bind(
      registrationId,
      event.id,
      "Private Visitor",
      "private@example.test",
      `${prefix}_code`,
      await sha256Hex(rawToken),
      Date.now(),
      Date.now(),
    )
    .run();
  const batch = env.DB.batch.bind(env.DB);
  vi.spyOn(env.DB, "batch").mockImplementationOnce(async (statements) => {
    await env.DB.prepare(
      "DELETE FROM event_staff WHERE event_id=? AND staff_id=?",
    )
      .bind(event.id, staffId)
      .run();
    return batch(statements);
  });
  expect(
    (
      await call("/check-in", staffToken, "POST", {
        eventId: event.id,
        rawToken,
      })
    ).status,
  ).toBe(403);
  expect(
    await env.DB.prepare(
      "SELECT status,checked_in_at FROM registrations WHERE id=?",
    )
      .bind(registrationId)
      .first(),
  ).toEqual({ status: "confirmed", checked_in_at: null });
  expect(
    await env.DB.prepare(
      "SELECT count(*) AS count FROM checkin_logs WHERE registration_id=?",
    )
      .bind(registrationId)
      .first(),
  ).toEqual({ count: 0 });
  expect(
    (
      await call("/check-in", adminToken, "POST", {
        eventId: event.id,
        rawToken,
      })
    ).status,
  ).toBe(200);
});

it("filters literal search characters across pages and excludes unpublished Staff data", async () => {
  const cover = "https://example.test/cloud-cover.jpg";
  const literal = await create({ title: "Cloud 100%_\\ lab", imageUrl: cover });
  const other = await create({ title: "Cloud ordinary lab" });
  for (const event of [literal, other])
    await call(`/admin/events/${event.id}`, adminToken, "PATCH", {
      status: "published",
    });
  const draft = await create();
  await call(`/admin/events/${literal.id}/staff`, adminToken, "POST", {
    staffId,
  });
  await call(`/admin/events/${draft.id}/staff`, adminToken, "POST", {
    staffId,
  });
  for (const q of ["%", "_", "\\"]) {
    for (const path of ["/events", "/admin/events", "/staff/events"]) {
      const response = await call(
        `${path}?q=${encodeURIComponent(q)}&limit=1`,
        path.startsWith("/staff") ? staffToken : adminToken,
      );
      expect(await response.json()).toMatchObject({
        events: [{ id: literal.id }],
        pagination: { total: 1 },
      });
    }
  }
  expect(
    await (await call("/events?q=Cloud&limit=1&page=2")).json(),
  ).toMatchObject({
    events: [expect.any(Object)],
    pagination: { total: 2, page: 2, totalPages: 2 },
  });
  expect(
    await (await call("/events?q=Cloud&limit=1&page=3")).json(),
  ).toMatchObject({ events: [], pagination: { total: 2 } });
  const staffData = (await (
    await call("/staff/events", staffToken)
  ).json()) as { events: Record<string, unknown>[] };
  expect(staffData.events).toHaveLength(1);
  expect(staffData.events[0].imageUrl).toBe(cover);
  expect(
    await (await call(`/staff/events/${literal.id}`, staffToken)).json(),
  ).toMatchObject({ imageUrl: cover });
  expect(Object.keys(staffData.events[0]).sort()).toEqual(
    [
      "id",
      "title",
      "slug",
      "imageUrl",
      "location",
      "startTime",
      "endTime",
      "status",
      "maxCapacity",
      "currentRegistrations",
      "checkedIn",
    ].sort(),
  );
  expect((await call(`/staff/events/${draft.id}`, staffToken)).status).toBe(
    404,
  );
  expect((await call(`/staff/events/${other.id}`, staffToken)).status).toBe(
    403,
  );
  for (const invalid of ["unknown", ids[0]])
    expect(
      (
        await call(`/admin/events/${literal.id}/staff`, adminToken, "POST", {
          staffId: invalid,
        })
      ).status,
    ).toBe(400);
  expect(
    (await call("/admin/events/missing/staff", adminToken, "POST", { staffId }))
      .status,
  ).toBe(404);
  expect(
    (await call(`/admin/events/${literal.id}/registrations?status=unknown`))
      .status,
  ).toBe(400);
});

it.each([
  "a".repeat(49),
  "a".repeat(100),
  "%".repeat(25),
  "_".repeat(25),
  "\\".repeat(25),
  "ộ".repeat(17),
  "ộ".repeat(100),
])("searches long literal text on every listing: %s", async (q) => {
  const event = await create({ title: q });
  await call(`/admin/events/${event.id}`, adminToken, "PATCH", {
    status: "published",
  });
  await call(`/admin/events/${event.id}/staff`, adminToken, "POST", {
    staffId,
  });
  await env.DB.prepare(
    "INSERT INTO registrations (id,event_id,attendee_name,attendee_email,ticket_code,qr_token_hash,status,created_at,updated_at) VALUES (?,?,?,?,?,?,'confirmed',?,?)",
  )
    .bind(
      `${prefix}_search`,
      event.id,
      q,
      "search@example.test",
      `${prefix}_code`,
      crypto.randomUUID(),
      1,
      1,
    )
    .run();
  for (const path of [
    "/events",
    "/admin/events",
    "/staff/events",
    `/admin/events/${event.id}/registrations`,
  ]) {
    const response = await call(
      `${path}?q=${encodeURIComponent(q)}`,
      path === "/staff/events" ? staffToken : adminToken,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      [path.endsWith("/registrations") ? "registrations" : "events"]: [
        expect.objectContaining({
          id: path.endsWith("/registrations") ? `${prefix}_search` : event.id,
        }),
      ],
      pagination: { total: 1 },
    });
  }
});

it("preserves ASCII-only case folding and bound literal searches", async () => {
  const event = await create({ title: "Cloud hội" });
  await call(`/admin/events/${event.id}`, adminToken, "PATCH", {
    status: "published",
  });
  for (const [q, total] of [
    ["cloud", 1],
    ["CLOUD", 1],
    ["hội", 1],
    ["HỘI", 0],
    ["%' OR 1=1 --", 0],
    ["", 1],
  ] as const) {
    const response = await call(`/events?q=${encodeURIComponent(q)}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ pagination: { total } });
  }
  for (const path of [
    "/events",
    "/admin/events",
    "/staff/events",
    `/admin/events/${event.id}/registrations`,
  ])
    expect(
      (
        await call(
          `${path}?q=${"a".repeat(101)}`,
          path === "/staff/events" ? staffToken : adminToken,
        )
      ).status,
    ).toBe(400);
});

it("counts all active registrations once regardless of multiple Staff assignments", async () => {
  const events = await Promise.all(
    Array.from({ length: 12 }, (_, i) => create({ title: `Event ${i}` })),
  );
  for (const event of events.slice(0, 2)) {
    for (const person of [staffId, otherStaff])
      await call(`/admin/events/${event.id}/staff`, adminToken, "POST", {
        staffId: person,
      });
  }
  for (const [index, status] of [
    "confirmed",
    "checked_in",
    "cancelled",
  ].entries()) {
    await env.DB.prepare(
      "INSERT INTO registrations (id,event_id,attendee_name,attendee_email,ticket_code,qr_token_hash,status,checked_in_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    )
      .bind(
        `${prefix}_reg_${index}`,
        events[index % 2].id,
        `Visitor ${index}`,
        `v${index}@example.test`,
        `${prefix}_${index}`,
        crypto.randomUUID(),
        status,
        status === "checked_in" ? 1 : null,
        1,
        1,
      )
      .run();
  }
  const response = await call("/admin/dashboard");
  expect(await response.json()).toMatchObject({
    summary: {
      totalEvents: 12,
      totalRegistrations: 2,
      totalCheckedIn: 1,
      totalStaff: 2,
    },
    statusCounts: { draft: 12 },
  });
  for (const event of events.slice(0, 2))
    await call(`/admin/events/${event.id}`, adminToken, "PATCH", {
      status: "published",
    });
  expect(await (await call("/staff/events", staffToken)).json()).toMatchObject({
    events: expect.arrayContaining([
      expect.objectContaining({ id: events[0].id, checkedIn: 0 }),
      expect.objectContaining({ id: events[1].id, checkedIn: 1 }),
    ]),
  });
  expect(
    await (await call(`/staff/events/${events[1].id}`, staffToken)).json(),
  ).toMatchObject({ checkedIn: 1 });
});

it("keeps legacy explicit slugs and uses a fallback for non-Latin names", async () => {
  const fallback = await create({ title: "東京の会議" });
  expect(fallback.slug).toMatch(/^su-kien-[a-z0-9]+$/);
  await create({ slug: "legacy-link" });
  const response = await call("/admin/events", adminToken, "POST", {
    title: "New title",
    slug: "legacy-link",
    location: "Hall",
    startTime: 1,
    endTime: 2,
    maxCapacity: 2,
  });
  expect(response.status).toBe(409);
});

it("assigns multiple Staff independently, supports several events and revokes only one pair", async () => {
  const a = await create();
  const b = await create();
  for (const event of [a, b])
    await call(`/admin/events/${event.id}`, adminToken, "PATCH", {
      status: "published",
    });
  expect(
    (await call(`/admin/events/${a.id}/staff`, adminToken, "POST", { staffId }))
      .status,
  ).toBe(201);
  expect(
    (
      await call(`/admin/events/${a.id}/staff`, adminToken, "POST", {
        staffId: otherStaff,
      })
    ).status,
  ).toBe(201);
  expect(
    (await call(`/admin/events/${a.id}/staff`, adminToken, "POST", { staffId }))
      .status,
  ).toBe(200);
  await call(`/admin/events/${b.id}/staff`, adminToken, "POST", { staffId });
  const list = await call("/staff/events", staffToken);
  expect(list.status).toBe(200);
  expect(await list.json()).toMatchObject({ pagination: { total: 2 } });
  expect((await call(`/admin/events/${a.id}/staff`, staffToken)).status).toBe(
    403,
  );
  expect(
    (await call(`/admin/events/${a.id}/staff/${staffId}`, adminToken, "DELETE"))
      .status,
  ).toBe(204);
  expect((await call(`/staff/events/${a.id}`, staffToken)).status).toBe(403);
  expect((await call(`/staff/events/${b.id}`, staffToken)).status).toBe(200);
  const roster = await call(`/admin/events/${a.id}/staff`);
  expect(await roster.json()).toMatchObject([{ id: otherStaff }]);
  const denied = await call("/check-in", staffToken, "POST", {
    eventId: a.id,
    rawToken: `tkn_${crypto.randomUUID()}`,
  });
  expect(denied.status).toBe(403);
});

it("returns aggregate Dashboard data and validates search filters", async () => {
  const event = await create();
  const response = await call("/admin/dashboard");
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    summary: {
      totalEvents: 1,
      totalRegistrations: 0,
      totalCheckedIn: 0,
      totalStaff: 2,
    },
    statusCounts: { draft: 1 },
    drafts: [{ id: event.id }],
  });
  expect((await call("/admin/dashboard", staffToken)).status).toBe(403);
  expect((await call("/admin/events?status=garbage")).status).toBe(400);
  expect((await call("/events?time=garbage")).status).toBe(400);
});

it("returns fourteen Vietnam calendar days, includes cancelled signups and buckets check-ins by their actual date", async () => {
  const event = await create();
  const now = Date.UTC(2026, 10, 8, 0, 30);
  vi.spyOn(Date, "now").mockReturnValue(now);
  const day = 86_400_000;
  const today = Date.UTC(2026, 10, 7, 17);
  const start = today - 13 * day;
  const cases = [
    { created: start - 1, checked: null, status: "confirmed" },
    { created: start, checked: null, status: "cancelled" },
    { created: today - 1, checked: today, status: "checked_in" },
    { created: today, checked: null, status: "confirmed" },
    { created: now + 1, checked: null, status: "confirmed" },
  ];
  for (const [i, row] of cases.entries())
    await env.DB.prepare(
      "INSERT INTO registrations (id,event_id,attendee_name,attendee_email,ticket_code,qr_token_hash,status,checked_in_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
    )
      .bind(
        `${prefix}_daily_${i}`,
        event.id,
        "Visitor",
        `daily${i}@example.test`,
        `${prefix}_daily_${i}`,
        crypto.randomUUID(),
        row.status,
        row.checked,
        row.created,
        row.created,
      )
      .run();
  const response = await call("/admin/dashboard");
  expect(response.status).toBe(200);
  const data = (await response.json()) as {
    dailyActivity: { day: number; registrations: number; checkins: number }[];
  };
  expect(data.dailyActivity).toHaveLength(14);
  expect(data.dailyActivity[0]).toEqual({
    day: start,
    registrations: 1,
    checkins: 0,
  });
  expect(data.dailyActivity[1]).toEqual({
    day: start + day,
    registrations: 0,
    checkins: 0,
  });
  expect(data.dailyActivity[12]).toEqual({
    day: today - day,
    registrations: 1,
    checkins: 0,
  });
  expect(data.dailyActivity[13]).toEqual({
    day: today,
    registrations: 1,
    checkins: 1,
  });
});

it("rejects a new registration after a published event ends without changing capacity", async () => {
  const event = await create({ startTime: 1, endTime: 2 });
  await call(`/admin/events/${event.id}`, adminToken, "PATCH", {
    status: "published",
  });
  const response = await call(`/events/${event.id}/register`, "", "POST", {
    attendeeName: "Visitor",
    attendeeEmail: "visitor@example.test",
  });
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({
    error: { code: "EVENT_NOT_OPEN" },
  });
  expect(
    await env.DB.prepare(
      "SELECT current_registrations AS count FROM events WHERE id=?",
    )
      .bind(event.id)
      .first(),
  ).toEqual({ count: 0 });
});
