import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exports } from "cloudflare:workers";
import type { RegistrationData } from "../../src/shared/types/api";
import app from "../../src/worker";

const now = 1_800_000_000_000;
const eventIds: string[] = [];
const adminIds: string[] = [];

async function seedEvent(options: {
  currentRegistrations?: number;
  id: string;
  maxCapacity: number;
  status?: "cancelled" | "completed" | "draft" | "published";
}) {
  const {
    id,
    maxCapacity,
    currentRegistrations = 0,
    status = "published",
  } = options;
  eventIds.push(id);

  await env.DB.prepare(
    `INSERT INTO events (
      id, title, slug, location, start_time, end_time, max_capacity,
      current_registrations, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      "Atomicity test event",
      `atomicity-${id}`,
      "Test venue",
      now + 60_000,
      now + 120_000,
      maxCapacity,
      currentRegistrations,
      status,
      now,
      now,
    )
    .run();
}

async function register(eventId: string, attendeeEmail: string) {
  return exports.default.fetch(
    `https://example.test/api/events/${eventId}/register`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        attendeeName: "Atomicity Attendee",
        attendeeEmail,
      }),
    },
  );
}

async function seedAdmin() {
  const id = `usr_atomic_admin_${crypto.randomUUID().slice(0, 8)}`;
  const token = `atomic-admin-${crypto.randomUUID()}`;
  adminIds.push(id);

  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO users (id, name, email, email_verified, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(id, "Atomic Admin", `${id}@example.test`, 1, "admin", now, now),
    env.DB.prepare(
      "INSERT INTO sessions (id, user_id, token, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(`ses_${id}`, id, token, now + 86_400_000, now, now),
  ]);

  return token;
}

async function updateEventAsAdmin(
  eventId: string,
  token: string,
  body: Record<string, unknown>,
) {
  return app.request(
    `https://example.test/api/admin/events/${eventId}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    env,
  );
}

function pauseNextEventUpdate() {
  let reached!: () => void;
  let resume!: () => void;
  const paused = new Promise<void>((resolve) => {
    reached = resolve;
  });
  const released = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const prepare = env.DB.prepare.bind(env.DB);
  let intercepted = false;

  // Delay the real write, leaving reads and the competing request on real D1.
  const wrap = (statement: D1PreparedStatement): D1PreparedStatement =>
    new Proxy(statement, {
      get(target, property) {
        if (property === "bind")
          return (...values: Parameters<D1PreparedStatement["bind"]>) =>
            wrap(target.bind(...values));
        if (property === "run" || property === "all" || property === "raw")
          return async () => {
            reached();
            await released;
            return target[property]();
          };
        const value = Reflect.get(target, property);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });

  vi.spyOn(env.DB, "prepare").mockImplementation((query) => {
    const statement = prepare(query);
    if (!intercepted && /^update\s+"?events"?\s/i.test(query.trim())) {
      intercepted = true;
      return wrap(statement);
    }
    return statement;
  });
  return { paused, resume };
}

async function eventCounts(eventId: string) {
  const event = await env.DB.prepare(
    "SELECT current_registrations FROM events WHERE id = ?",
  )
    .bind(eventId)
    .first<{ current_registrations: number }>();
  const registrations = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM registrations WHERE event_id = ? AND status != 'cancelled'",
  )
    .bind(eventId)
    .first<{ count: number }>();

  return {
    currentRegistrations: event?.current_registrations,
    registrations: registrations?.count,
  };
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ messageId: "email_test_delivery" }),
    }),
  );
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const eventId of eventIds.splice(0)) {
    await env.DB.prepare("DELETE FROM registrations WHERE event_id = ?")
      .bind(eventId)
      .run();
    await env.DB.prepare("DELETE FROM events WHERE id = ?").bind(eventId).run();
  }
  for (const adminId of adminIds.splice(0)) {
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?")
      .bind(adminId)
      .run();
    await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(adminId).run();
  }
});

describe("atomic registration", () => {
  it("does not misreport an unrelated registration constraint as a duplicate email", async () => {
    const eventId = "evt_registration_fault";
    await seedEvent({ id: eventId, maxCapacity: 2 });
    await env.DB.prepare(`CREATE TRIGGER reject_registration BEFORE INSERT ON registrations
      BEGIN SELECT RAISE(ABORT, 'injected database failure'); END`).run();
    try {
      const response = await register(eventId, "fault@example.test");
      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "INTERNAL_ERROR" },
      });
      expect(await eventCounts(eventId)).toEqual({
        currentRegistrations: 0,
        registrations: 0,
      });
    } finally {
      await env.DB.prepare("DROP TRIGGER reject_registration").run();
    }
  });

  it("does not misreport an unrelated event insert failure as a duplicate slug", async () => {
    const token = await seedAdmin();
    await env.DB.prepare(`CREATE TRIGGER reject_event BEFORE INSERT ON events
      BEGIN SELECT RAISE(ABORT, 'injected database failure'); END`).run();
    try {
      const response = await app.request(
        "https://example.test/api/admin/events",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: "Fault event",
            slug: "fault-event",
            location: "Test",
            startTime: now,
            endTime: now + 1_000,
            maxCapacity: 10,
          }),
        },
        env,
      );
      expect(response.status).toBe(500);
      await expect(response.json()).resolves.toMatchObject({
        error: { code: "INTERNAL_ERROR" },
      });
    } finally {
      await env.DB.prepare("DROP TRIGGER reject_event").run();
    }
  });

  it("issues a registration payload whose token can retrieve the documented ticket view", async () => {
    const eventId = "evt_ticket_response_contract";
    await seedEvent({ id: eventId, maxCapacity: 2 });
    const response = await register(eventId, "contract@example.test");
    const body = (await response.json()) as RegistrationData;

    expect(response.status).toBe(201);
    expect(body).toEqual({
      registrationId: expect.stringMatching(/^reg_/),
      ticketCode: expect.stringMatching(/^EVT-/),
      rawToken: expect.stringMatching(/^tkn_/),
      claimUrl: expect.stringContaining("/ticket/EVT-"),
      attendeeName: "Atomicity Attendee",
      attendeeEmail: "contract@example.test",
      eventTitle: "Atomicity test event",
      startTime: now + 60_000,
    });
    const { registrationId, ticketCode, rawToken, claimUrl } = body;
    const claimLink = new URL(claimUrl);
    expect(claimLink.pathname).toBe(`/ticket/${ticketCode}`);
    expect(claimLink.searchParams.get("token")).toBe(rawToken);

    const claim = await exports.default.fetch(
      `https://example.test/api/tickets/${ticketCode}?token=${encodeURIComponent(rawToken)}`,
    );
    expect(claim.status).toBe(200);
    await expect(claim.json()).resolves.toEqual({
      id: registrationId,
      ticketCode,
      attendeeName: "Atomicity Attendee",
      attendeeEmail: "contract@example.test",
      status: "confirmed",
      checkedInAt: null,
      createdAt: expect.any(Number),
      qrToken: rawToken,
      event: {
        id: eventId,
        title: "Atomicity test event",
        deletedAt: null,
        slug: `atomicity-${eventId}`,
        location: "Test venue",
        startTime: now + 60_000,
        endTime: now + 120_000,
        status: "published",
      },
    });
  });

  it("rejects a whitespace-only name without creating a ticket or reserving capacity", async () => {
    const eventId = "evt_blank_attendee_name";
    await seedEvent({ id: eventId, maxCapacity: 2 });

    const response = await exports.default.fetch(
      `https://example.test/api/events/${eventId}/register`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendeeName: "  ",
          attendeeEmail: "blank-name@example.test",
        }),
      },
    );

    expect(response.status).toBe(400);
    expect(await eventCounts(eventId)).toEqual({
      currentRegistrations: 0,
      registrations: 0,
    });
  });

  it("rejects invalid pagination on the admin event list", async () => {
    const token = await seedAdmin();

    const response = await exports.default.fetch(
      "https://example.test/api/admin/events?limit=abc",
      { headers: { Authorization: `Bearer ${token}` } },
    );

    expect(response.status).toBe(400);
  });

  it("uses one D1 batch for the registration insert and capacity increment", async () => {
    const eventId = "evt_batch_registration";
    await seedEvent({ id: eventId, maxCapacity: 2 });
    const batch = vi.spyOn(env.DB, "batch");

    const response = await register(eventId, "batch@example.test");

    expect(response.status).toBe(201);
    expect(batch).toHaveBeenCalledOnce();
    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      "https://api.brevo.com/v3/smtp/email",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "api-key": "test-only-brevo-api-key",
        }),
        body: expect.stringContaining('"email":"tickets@example.test"'),
      }),
    );
  });

  it("allows at most one registration when concurrent requests contend for one place", async () => {
    const eventId = "evt_one_remaining_place";
    await seedEvent({ id: eventId, maxCapacity: 1 });

    const responses = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        register(eventId, `attendee-${index}@example.test`),
      ),
    );
    const counts = await eventCounts(eventId);

    expect(
      responses.filter((response) => response.status === 201),
    ).toHaveLength(1);
    expect(counts).toEqual({ currentRegistrations: 1, registrations: 1 });
  });

  it("keeps the active-email unique rule when a registration transaction is rejected", async () => {
    const eventId = "evt_duplicate_active_email";
    await seedEvent({ id: eventId, maxCapacity: 2 });
    await register(eventId, "duplicate@example.test");

    const duplicateResponse = await register(eventId, "duplicate@example.test");
    const counts = await eventCounts(eventId);

    expect(duplicateResponse.status).toBe(409);
    expect(counts).toEqual({ currentRegistrations: 1, registrations: 1 });
  });

  it("rejects an admin attempt to reduce capacity below active registrations", async () => {
    const eventId = "evt_capacity_floor";
    await seedEvent({
      id: eventId,
      maxCapacity: 2,
      currentRegistrations: 2,
    });
    const token = await seedAdmin();

    const response = await updateEventAsAdmin(eventId, token, {
      maxCapacity: 1,
    });

    expect(response.status).toBe(409);
  });

  it("does not reopen a terminal event for registration", async () => {
    const eventId = "evt_terminal_status";
    await seedEvent({ id: eventId, maxCapacity: 2, status: "cancelled" });
    const token = await seedAdmin();

    const response = await updateEventAsAdmin(eventId, token, {
      status: "published",
    });

    expect(response.status).toBe(409);
  });

  it("does not allow a terminal event to be reopened through draft", async () => {
    const eventId = "evt_terminal_draft_bypass";
    await seedEvent({ id: eventId, maxCapacity: 2, status: "cancelled" });
    const token = await seedAdmin();

    const draftResponse = await updateEventAsAdmin(eventId, token, {
      status: "draft",
    });
    const publishResponse = await updateEventAsAdmin(eventId, token, {
      status: "published",
    });
    const event = await env.DB.prepare("SELECT status FROM events WHERE id = ?")
      .bind(eventId)
      .first<{ status: string }>();

    expect(draftResponse.status).toBe(409);
    expect(publishResponse.status).toBe(409);
    expect(event).toEqual({ status: "cancelled" });
  });

  it.each(["cancelled", "completed"] as const)(
    "rejects a stale publish after a concurrent update to %s",
    async (status) => {
      const eventId = `evt_concurrent_${status}`;
      await seedEvent({ id: eventId, maxCapacity: 2, status: "draft" });
      const token = await seedAdmin();
      const barrier = pauseNextEventUpdate();
      const publishing = updateEventAsAdmin(eventId, token, {
        status: "published",
      });
      try {
        await barrier.paused;
        const terminal = await updateEventAsAdmin(eventId, token, { status });
        expect(terminal.status).toBe(200);
      } finally {
        barrier.resume();
      }
      const response = await publishing;
      expect(response.status).toBe(409);
      expect(
        await env.DB.prepare("SELECT status FROM events WHERE id = ?")
          .bind(eventId)
          .first(),
      ).toEqual({ status });
    },
  );

  it("reports a time constraint when concurrent one-sided patches overlap", async () => {
    const eventId = "evt_concurrent_time_patch";
    await seedEvent({ id: eventId, maxCapacity: 2 });
    const token = await seedAdmin();
    const barrier = pauseNextEventUpdate();
    const movingStart = updateEventAsAdmin(eventId, token, {
      startTime: now + 110_000,
    });
    try {
      await barrier.paused;
      const movingEnd = await updateEventAsAdmin(eventId, token, {
        endTime: now + 100_000,
      });
      expect(movingEnd.status).toBe(200);
    } finally {
      barrier.resume();
    }
    const response = await movingStart;
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      error: {
        code: "VALIDATION_ERROR",
        message: expect.stringContaining("Thời gian"),
      },
    });
    expect(
      await env.DB.prepare(
        "SELECT start_time, end_time FROM events WHERE id = ?",
      )
        .bind(eventId)
        .first(),
    ).toEqual({ start_time: now + 60_000, end_time: now + 100_000 });
  });

  it("reports a capacity constraint when registrations fill places during an admin update", async () => {
    const eventId = "evt_concurrent_capacity_patch";
    await seedEvent({ id: eventId, maxCapacity: 2 });
    const token = await seedAdmin();
    const barrier = pauseNextEventUpdate();
    const reducingCapacity = updateEventAsAdmin(eventId, token, {
      maxCapacity: 1,
    });
    try {
      await barrier.paused;
      expect((await register(eventId, "capacity-a@example.test")).status).toBe(
        201,
      );
      expect((await register(eventId, "capacity-b@example.test")).status).toBe(
        201,
      );
    } finally {
      barrier.resume();
    }
    const response = await reducingCapacity;
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "CONFLICT", message: expect.stringContaining("Sức chứa") },
    });
    expect(await eventCounts(eventId)).toEqual({
      currentRegistrations: 2,
      registrations: 2,
    });
  });

  it("formats analytics slots in Vietnam time independently of the runtime timezone", async () => {
    const eventId = "evt_analytics_timezone";
    await seedEvent({ id: eventId, maxCapacity: 2 });
    const token = await seedAdmin();
    const slot = Date.UTC(2026, 10, 6, 1, 15);
    await env.DB.prepare(`INSERT INTO checkin_logs (id, event_id, staff_id, scanned_hash, scanned_at, scan_result)
      VALUES (?, ?, ?, ?, ?, 'success')`)
      .bind(
        "log_analytics_timezone",
        eventId,
        adminIds[adminIds.length - 1],
        "timezone-test-hash",
        slot,
      )
      .run();
    try {
      const response = await exports.default.fetch(
        `https://example.test/api/admin/events/${eventId}/analytics`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        timeSeries: [{ timeSlot: slot, formattedTime: "08:15", count: 1 }],
      });
    } finally {
      await env.DB.prepare("DELETE FROM checkin_logs WHERE event_id = ?")
        .bind(eventId)
        .run();
    }
  });

  it("rejects a one-sided time update that would put the end before the start", async () => {
    const eventId = "evt_invalid_time_patch";
    await seedEvent({ id: eventId, maxCapacity: 2 });
    const token = await seedAdmin();

    const response = await updateEventAsAdmin(eventId, token, {
      endTime: now + 30_000,
    });
    const event = await env.DB.prepare(
      "SELECT start_time, end_time FROM events WHERE id = ?",
    )
      .bind(eventId)
      .first<{ start_time: number; end_time: number }>();

    expect(response.status).toBe(400);
    expect(event).toEqual({
      start_time: now + 60_000,
      end_time: now + 120_000,
    });
  });
});
