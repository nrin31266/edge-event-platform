import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exports } from "cloudflare:workers";
import type { ApiResponse, RegistrationData } from "../../src/shared/types/api";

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
  return exports.default.fetch(
    `https://example.test/api/admin/events/${eventId}`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );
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
      json: async () => ({ id: "email_test_delivery" }),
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
  it("issues a registration payload whose token can retrieve the documented ticket view", async () => {
    const eventId = "evt_ticket_response_contract";
    await seedEvent({ id: eventId, maxCapacity: 2 });
    const response = await register(eventId, "contract@example.test");
    const body = (await response.json()) as ApiResponse<RegistrationData>;

    expect(response.status).toBe(201);
    expect(body.data).toEqual({
      registrationId: expect.stringMatching(/^reg_/),
      ticketCode: expect.stringMatching(/^EVT-/),
      rawToken: expect.stringMatching(/^tkn_/),
      claimUrl: expect.stringContaining("/ticket/EVT-"),
      attendeeName: "Atomicity Attendee",
      attendeeEmail: "contract@example.test",
      eventTitle: "Atomicity test event",
      startTime: now + 60_000,
    });
    if (!body.data) throw new Error("Missing registration response data");
    const { registrationId, ticketCode, rawToken, claimUrl } = body.data;
    const claimLink = new URL(claimUrl);
    expect(claimLink.pathname).toBe(`/ticket/${ticketCode}`);
    expect(claimLink.searchParams.get("token")).toBe(rawToken);

    const claim = await exports.default.fetch(
      `https://example.test/api/tickets/${ticketCode}?token=${encodeURIComponent(rawToken)}`,
    );
    expect(claim.status).toBe(200);
    await expect(claim.json()).resolves.toEqual({
      success: true,
      data: {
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
          slug: `atomicity-${eventId}`,
          location: "Test venue",
          startTime: now + 60_000,
          endTime: now + 120_000,
          status: "published",
        },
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
      "https://api.resend.com/emails",
      expect.objectContaining({ method: "POST" }),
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
