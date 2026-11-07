import { env } from "cloudflare:workers";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import app from "../../src/worker";
import { registerAttendee } from "../../src/react-app/features/registration/api";
import { fetchTicket } from "../../src/react-app/features/tickets/api";
import { parseTicketRoute } from "../../src/react-app/features/tickets/navigation";
import { getTicketStatus } from "../../src/react-app/features/tickets/ticket-status";
import { createTicketQrPixels } from "../../src/react-app/features/tickets/ticket-qr";
import decodeQR from "qr/decode.js";

const id = "evt_ticket_ui_integration";
beforeEach(async () => {
  await env.DB.prepare(`INSERT INTO events (
    id, title, slug, location, start_time, end_time, max_capacity, current_registrations, status, created_at, updated_at
  ) VALUES (?, 'Ticket UI event', 'ticket-ui-event', 'Hall A', 1800000000000, 1800003600000, 10, 0, 'published', 1800000000000, 1800000000000)`)
    .bind(id)
    .run();
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    if (typeof input !== "string" || !input.startsWith("/api/"))
      throw new Error("External request forbidden in ticket UI test");
    return app.request(
      new Request(new URL(input, "https://example.test"), init),
      undefined,
      { ...env, BREVO_API_KEY: "" },
    );
  });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await env.DB.prepare("DELETE FROM registrations WHERE event_id = ?")
    .bind(id)
    .run();
  await env.DB.prepare("DELETE FROM events WHERE id = ?").bind(id).run();
});

it("reopens an issued secret link through the real API without re-registering", async () => {
  const receipt = await registerAttendee(id, {
    attendeeName: "Local Attendee",
    attendeeEmail: "ticket-ui@example.test",
  });
  const route = parseTicketRoute(new URL(receipt.claimUrl));
  expect(route !== null).toBe(true);
  if (!route) return;
  const ticket = await fetchTicket(
    route.ticketCode,
    route.token,
    new AbortController().signal,
  );
  const reopened = await fetchTicket(
    route.ticketCode,
    route.token,
    new AbortController().signal,
  );
  expect(ticket.ticketCode === receipt.ticketCode).toBe(true);
  expect(reopened.status).toBe("confirmed");
  expect(ticket.attendeeName).toBe("Local Attendee");
  expect(ticket.event.location).toBe("Hall A");
  // Boolean assertion avoids printing an issued token if this test ever fails.
  expect(decodeQR(createTicketQrPixels(ticket.qrToken)) === route.token).toBe(
    true,
  );
  expect(
    await env.DB.prepare(
      "SELECT current_registrations FROM events WHERE id = ?",
    )
      .bind(id)
      .first(),
  ).toEqual({ current_registrations: 1 });
  await expect(
    fetchTicket(
      route.ticketCode,
      "tkn_invalid_fixture",
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ code: "INVALID_TICKET" });
});

it.each(["checked_in", "cancelled"] as const)(
  "reads %s tickets but does not offer a usable check-in QR",
  async (status) => {
    const receipt = await registerAttendee(id, {
      attendeeName: "Local Attendee",
      attendeeEmail: "ticket-ui@example.test",
    });
    const route = parseTicketRoute(new URL(receipt.claimUrl));
    if (!route) throw new Error("Invalid test receipt");
    await env.DB.prepare(
      "UPDATE registrations SET status = ?, checked_in_at = ? WHERE event_id = ?",
    )
      .bind(status, status === "checked_in" ? 1800000000000 : null, id)
      .run();
    const ticket = await fetchTicket(
      route.ticketCode,
      route.token,
      new AbortController().signal,
    );
    expect(ticket.status).toBe(status);
    expect(getTicketStatus(ticket).canUseQr).toBe(false);
  },
);
