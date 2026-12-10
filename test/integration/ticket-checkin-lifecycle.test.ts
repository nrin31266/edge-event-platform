import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it } from "vitest";
import { sha256Hex } from "../../src/worker/utils/crypto";

const now = 1_800_000_000_000;
const eventIds: string[] = [];
const registrationIds: string[] = [];
const staffIds: string[] = [];

type TicketFixture = {
  attendeeEmail: string;
  eventId: string;
  rawToken: string;
  registrationId: string;
  ticketCode: string;
};

async function seedStaffSession() {
  const staffId = `usr_checkin_${crypto.randomUUID().slice(0, 8)}`;
  const token = `staff-session-${crypto.randomUUID()}`;
  staffIds.push(staffId);

  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO users (id, name, email, email_verified, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      staffId,
      "Check-in Staff",
      `${staffId}@example.test`,
      1,
      "staff",
      now,
      now,
    ),
    env.DB.prepare(
      "INSERT INTO sessions (id, user_id, token, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(`ses_${staffId}`, staffId, token, now + 86_400_000, now, now),
  ]);

  for (const eventId of eventIds) {
    await env.DB.prepare(
      "INSERT INTO event_staff (event_id,staff_id,assigned_at) VALUES (?,?,?)",
    )
      .bind(eventId, staffId, now)
      .run();
  }

  return token;
}

async function seedTicketFixture(
  prefix = "reg_ticket_",
): Promise<TicketFixture> {
  const eventId = `evt_ticket_${crypto.randomUUID().slice(0, 8)}`;
  const registrationId = `${prefix}${crypto.randomUUID().slice(0, 8)}`;
  const rawToken = `tkn_${crypto.randomUUID()}`;
  const ticketCode = `EVT-${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
  const attendeeEmail = `${registrationId}@example.test`;
  eventIds.push(eventId);
  registrationIds.push(registrationId);

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO events (
        id, title, slug, location, start_time, end_time, max_capacity,
        current_registrations, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      eventId,
      "Ticket lifecycle test event",
      `ticket-lifecycle-${eventId}`,
      "Test venue",
      now + 60_000,
      now + 120_000,
      5,
      1,
      "published",
      now,
      now,
    ),
    env.DB.prepare(
      `INSERT INTO registrations (
        id, event_id, attendee_name, attendee_email, ticket_code,
        qr_token_hash, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?, ?)`,
    ).bind(
      registrationId,
      eventId,
      "Ticket Attendee",
      attendeeEmail,
      ticketCode,
      await sha256Hex(rawToken),
      now,
      now,
    ),
  ]);

  return { attendeeEmail, eventId, rawToken, registrationId, ticketCode };
}

function scan(staffToken: string, eventId: string, rawToken: string) {
  return exports.default.fetch("https://example.test/api/check-in", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${staffToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ eventId, rawToken }),
  });
}

afterEach(async () => {
  for (const registrationId of registrationIds.splice(0)) {
    await env.DB.prepare("DELETE FROM checkin_logs WHERE registration_id = ?")
      .bind(registrationId)
      .run();
    await env.DB.prepare("DELETE FROM registrations WHERE id = ?")
      .bind(registrationId)
      .run();
  }
  for (const eventId of eventIds.splice(0)) {
    await env.DB.prepare("DELETE FROM checkin_logs WHERE event_id = ?")
      .bind(eventId)
      .run();
    await env.DB.prepare("DELETE FROM events WHERE id = ?").bind(eventId).run();
  }
  for (const staffId of staffIds.splice(0)) {
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?")
      .bind(staffId)
      .run();
    await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(staffId).run();
  }
});

describe("ticket claim", () => {
  it("keeps simulated registrations available for counts only", async () => {
    const ticket = await seedTicketFixture("demo-reg-test-");
    const staffToken = await seedStaffSession();
    const claim = await exports.default.fetch(
      `https://example.test/api/tickets/${ticket.ticketCode}?token=${ticket.rawToken}`,
    );
    const checkin = await scan(staffToken, ticket.eventId, ticket.rawToken);
    const cancel = await exports.default.fetch(
      `https://example.test/api/events/${ticket.eventId}/cancel-registration`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendeeEmail: ticket.attendeeEmail,
          ticketCode: ticket.ticketCode,
        }),
      },
    );
    expect([claim.status, checkin.status, cancel.status]).toEqual([
      404, 404, 400,
    ]);
    const counts = await env.DB.prepare(
      "SELECT r.status, e.current_registrations FROM registrations r JOIN events e ON e.id = r.event_id WHERE r.id = ?",
    );
    await expect(counts.bind(ticket.registrationId).first()).resolves.toEqual({
      status: "confirmed",
      current_registrations: 1,
    });
  });
  it("returns a ticket only when its opaque token is valid", async () => {
    const ticket = await seedTicketFixture();

    const validResponse = await exports.default.fetch(
      `https://example.test/api/tickets/${ticket.ticketCode}?token=${ticket.rawToken}`,
    );
    const invalidResponse = await exports.default.fetch(
      `https://example.test/api/tickets/${ticket.ticketCode}?token=tkn_invalid`,
    );
    const missingTokenResponse = await exports.default.fetch(
      `https://example.test/api/tickets/${ticket.ticketCode}`,
    );

    expect(validResponse.status).toBe(200);
    expect(validResponse.headers.get("Cache-Control")).toBe("no-store");
    await expect(validResponse.json()).resolves.toMatchObject({
      id: ticket.registrationId,
      ticketCode: ticket.ticketCode,
      qrToken: ticket.rawToken,
    });
    expect(invalidResponse.status).toBe(404);
    expect(missingTokenResponse.status).toBe(400);
  });
});

describe("check-in", () => {
  it("requires a session before checking an issued ticket", async () => {
    const ticket = await seedTicketFixture();
    const response = await exports.default.fetch(
      "https://example.test/api/check-in",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: ticket.eventId,
          rawToken: ticket.rawToken,
        }),
      },
    );
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "UNAUTHENTICATED" },
    });
  });

  it("rejects an unknown event without a foreign-key error", async () => {
    const ticket = await seedTicketFixture();
    const staffToken = await seedStaffSession();
    const response = await scan(staffToken, "evt_missing", ticket.rawToken);
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "FORBIDDEN" },
    });
  });

  it("records one success and one duplicate for concurrent requests", async () => {
    const ticket = await seedTicketFixture();
    const staffToken = await seedStaffSession();
    const responses = await Promise.all([
      scan(staffToken, ticket.eventId, ticket.rawToken),
      scan(staffToken, ticket.eventId, ticket.rawToken),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 409,
    ]);
    const logs = await env.DB.prepare(
      "SELECT scan_result, staff_id FROM checkin_logs WHERE registration_id = ? ORDER BY scan_result",
    )
      .bind(ticket.registrationId)
      .all();
    expect(logs.results).toEqual([
      { scan_result: "already_used", staff_id: staffIds.at(-1) },
      { scan_result: "success", staff_id: staffIds.at(-1) },
    ]);
  });

  it("distinguishes malformed, unknown, and wrong-event tokens", async () => {
    const ticket = await seedTicketFixture();
    const other = await seedTicketFixture();
    const staffToken = await seedStaffSession();
    const cases = [
      [ticket.eventId, "invalid QR", 400, "VALIDATION_ERROR"],
      [ticket.eventId, "tkn_invalid", 400, "VALIDATION_ERROR"],
      [ticket.eventId, `${ticket.rawToken}\n`, 400, "VALIDATION_ERROR"],
      [ticket.eventId, `tkn_${"x".repeat(4096)}`, 400, "VALIDATION_ERROR"],
      [ticket.eventId, `tkn_${crypto.randomUUID()}`, 404, "TICKET_INVALID"],
      [other.eventId, ticket.rawToken, 400, "TICKET_EVENT_MISMATCH"],
    ] as const;
    for (const [eventId, rawToken, status, code] of cases) {
      const response = await scan(staffToken, eventId, rawToken);
      expect(response.status).toBe(status);
      await expect(response.json()).resolves.toMatchObject({ error: { code } });
    }
  });
  it.each([
    {
      eventStatus: "published",
      ticketStatus: "cancelled",
      code: "TICKET_CANCELLED",
    },
    { eventStatus: "draft", ticketStatus: "confirmed", code: "EVENT_NOT_OPEN" },
    {
      eventStatus: "cancelled",
      ticketStatus: "confirmed",
      code: "EVENT_NOT_OPEN",
    },
    {
      eventStatus: "completed",
      ticketStatus: "confirmed",
      code: "EVENT_NOT_OPEN",
    },
  ])(
    "returns $code for a $ticketStatus ticket at a $eventStatus event",
    async ({ eventStatus, ticketStatus, code }) => {
      const ticket = await seedTicketFixture();
      const staffToken = await seedStaffSession();
      await env.DB.batch([
        env.DB.prepare("UPDATE events SET status = ? WHERE id = ?").bind(
          eventStatus,
          ticket.eventId,
        ),
        env.DB.prepare("UPDATE registrations SET status = ? WHERE id = ?").bind(
          ticketStatus,
          ticket.registrationId,
        ),
      ]);

      const response = await exports.default.fetch(
        "https://example.test/api/check-in",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${staffToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            eventId: ticket.eventId,
            rawToken: ticket.rawToken,
          }),
        },
      );

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ error: { code } });
      const registration = await env.DB.prepare(
        "SELECT status FROM registrations WHERE id = ?",
      )
        .bind(ticket.registrationId)
        .first<{ status: string }>();
      expect(registration).toEqual({ status: ticketStatus });
    },
  );

  it("records a successful scan then rejects and logs a repeat scan", async () => {
    const ticket = await seedTicketFixture();
    const staffToken = await seedStaffSession();
    const request = () =>
      exports.default.fetch("https://example.test/api/check-in", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${staffToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          eventId: ticket.eventId,
          rawToken: ticket.rawToken,
        }),
      });

    const firstResponse = await request();
    const repeatResponse = await request();
    const registration = await env.DB.prepare(
      "SELECT status FROM registrations WHERE id = ?",
    )
      .bind(ticket.registrationId)
      .first<{ status: string }>();
    const logs = await env.DB.prepare(
      "SELECT scan_result FROM checkin_logs WHERE registration_id = ? ORDER BY scanned_at ASC",
    )
      .bind(ticket.registrationId)
      .all<{ scan_result: string }>();

    expect(firstResponse.status).toBe(200);
    expect(repeatResponse.status).toBe(409);
    await expect(repeatResponse.json()).resolves.toMatchObject({
      error: { code: "TICKET_ALREADY_USED" },
    });
    expect(registration).toEqual({ status: "checked_in" });
    expect(logs.results).toEqual([
      { scan_result: "success" },
      { scan_result: "already_used" },
    ]);
  });

  it("rolls back a successful check-in when its audit log cannot be written", async () => {
    const ticket = await seedTicketFixture();
    const staffToken = await seedStaffSession();
    const triggerName = `reject_success_log_${crypto.randomUUID().replaceAll("-", "")}`;

    await env.DB.prepare(`
      CREATE TRIGGER ${triggerName}
      BEFORE INSERT ON checkin_logs
      WHEN NEW.scan_result = 'success'
      BEGIN
        SELECT RAISE(ABORT, 'forced check-in audit failure');
      END;
    `).run();

    try {
      const response = await exports.default.fetch(
        "https://example.test/api/check-in",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${staffToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            eventId: ticket.eventId,
            rawToken: ticket.rawToken,
          }),
        },
      );
      const registration = await env.DB.prepare(
        "SELECT status, checked_in_at, checked_in_by FROM registrations WHERE id = ?",
      )
        .bind(ticket.registrationId)
        .first<{
          checked_in_at: number | null;
          checked_in_by: string | null;
          status: string;
        }>();
      const logs = await env.DB.prepare(
        "SELECT scan_result FROM checkin_logs WHERE registration_id = ?",
      )
        .bind(ticket.registrationId)
        .all<{ scan_result: string }>();

      expect(response.status).toBe(500);
      expect(registration).toEqual({
        status: "confirmed",
        checked_in_at: null,
        checked_in_by: null,
      });
      expect(logs.results).toEqual([]);
    } finally {
      await env.DB.prepare(`DROP TRIGGER IF EXISTS ${triggerName}`).run();
    }
  });
});

describe("registration cancellation", () => {
  it("cancels a confirmed ticket and releases one event place", async () => {
    const ticket = await seedTicketFixture();

    const response = await exports.default.fetch(
      `https://example.test/api/events/${ticket.eventId}/cancel-registration`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendeeEmail: ticket.attendeeEmail,
          ticketCode: ticket.ticketCode,
        }),
      },
    );
    const event = await env.DB.prepare(
      "SELECT current_registrations FROM events WHERE id = ?",
    )
      .bind(ticket.eventId)
      .first<{ current_registrations: number }>();
    const registration = await env.DB.prepare(
      "SELECT status FROM registrations WHERE id = ?",
    )
      .bind(ticket.registrationId)
      .first<{ status: string }>();

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(event).toEqual({ current_registrations: 0 });
    expect(registration).toEqual({ status: "cancelled" });
  });

  it("rejects cancellation when ticket code or email does not match, keeping registration confirmed and counter unchanged", async () => {
    const ticket = await seedTicketFixture();

    const responseWrongEmail = await exports.default.fetch(
      `https://example.test/api/events/${ticket.eventId}/cancel-registration`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendeeEmail: "wrong-attendee@example.test",
          ticketCode: ticket.ticketCode,
        }),
      },
    );

    const responseWrongTicket = await exports.default.fetch(
      `https://example.test/api/events/${ticket.eventId}/cancel-registration`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attendeeEmail: ticket.attendeeEmail,
          ticketCode: "EVT-INVALID",
        }),
      },
    );

    const event = await env.DB.prepare(
      "SELECT current_registrations FROM events WHERE id = ?",
    )
      .bind(ticket.eventId)
      .first<{ current_registrations: number }>();
    const registration = await env.DB.prepare(
      "SELECT status FROM registrations WHERE id = ?",
    )
      .bind(ticket.registrationId)
      .first<{ status: string }>();

    expect(responseWrongEmail.status).toBe(400);
    expect(responseWrongTicket.status).toBe(400);
    expect(event).toEqual({ current_registrations: 1 });
    expect(registration).toEqual({ status: "confirmed" });
  });

  it("rejects a second cancellation attempt with 400 and does not decrement counter further", async () => {
    const ticket = await seedTicketFixture();

    const payload = {
      attendeeEmail: ticket.attendeeEmail,
      ticketCode: ticket.ticketCode,
    };

    const firstResponse = await exports.default.fetch(
      `https://example.test/api/events/${ticket.eventId}/cancel-registration`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );

    const secondResponse = await exports.default.fetch(
      `https://example.test/api/events/${ticket.eventId}/cancel-registration`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );

    const event = await env.DB.prepare(
      "SELECT current_registrations FROM events WHERE id = ?",
    )
      .bind(ticket.eventId)
      .first<{ current_registrations: number }>();
    const registration = await env.DB.prepare(
      "SELECT status FROM registrations WHERE id = ?",
    )
      .bind(ticket.registrationId)
      .first<{ status: string }>();

    expect(firstResponse.status).toBe(204);
    expect(secondResponse.status).toBe(400);
    expect(event).toEqual({ current_registrations: 0 });
    expect(registration).toEqual({ status: "cancelled" });
  });

  it("handles concurrent cancellation requests cleanly, allowing only one to succeed and keeping counter non-negative", async () => {
    const ticket = await seedTicketFixture();

    const payload = {
      attendeeEmail: ticket.attendeeEmail,
      ticketCode: ticket.ticketCode,
    };

    const cancel = () =>
      exports.default.fetch(
        `https://example.test/api/events/${ticket.eventId}/cancel-registration`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

    const responses = await Promise.all([cancel(), cancel()]);
    const statuses = responses.map((r) => r.status);

    expect(statuses.filter((s) => s === 204)).toHaveLength(1);
    expect(statuses.filter((s) => s === 400)).toHaveLength(1);

    const event = await env.DB.prepare(
      "SELECT current_registrations FROM events WHERE id = ?",
    )
      .bind(ticket.eventId)
      .first<{ current_registrations: number }>();
    const registration = await env.DB.prepare(
      "SELECT status FROM registrations WHERE id = ?",
    )
      .bind(ticket.registrationId)
      .first<{ status: string }>();

    expect(event?.current_registrations).toBe(0);
    expect(registration).toEqual({ status: "cancelled" });
  });
});
