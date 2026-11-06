import { env } from "cloudflare:workers";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import app from "../../src/worker";
import { createRegistrationSubmitter } from "../../src/react-app/features/registration/submit-registration";

const id = "evt_registration_ui";
const values = {
  attendeeName: "  Local Attendee  ",
  attendeeEmail: " LOCAL@EXAMPLE.TEST ",
  attendeePhone: "",
};

beforeEach(() => {
  // Real Hono/D1 behavior; explicitly simulate email, never call Brevo.
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    if (typeof input !== "string" || !input.startsWith("/api/events/"))
      throw new Error("Unexpected external request");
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
async function seed(status = "published", capacity = 3) {
  await env.DB.prepare(`INSERT INTO events (
    id, title, slug, location, start_time, end_time, max_capacity,
    current_registrations, status, created_at, updated_at
  ) VALUES (?, 'Registration UI test', 'registration-ui-test', 'Hall A',
    1800000000000, 1800003600000, ?, 0, ?, 1799990000000, 1799990000000)`)
    .bind(id, capacity, status)
    .run();
}

it("registers through the real API, omits an empty phone, and handles duplicate email", async () => {
  await seed();
  const result = await createRegistrationSubmitter()(id, values);
  expect(result.status).toBe("success");
  if (result.status !== "success") return;
  expect(result.receipt).toMatchObject({
    attendeeName: "Local Attendee",
    attendeeEmail: "local@example.test",
    eventTitle: "Registration UI test",
    ticketCode: expect.stringMatching(/^EVT-/),
  });
  expect(result.receipt).not.toHaveProperty("rawToken");
  expect(
    await env.DB.prepare(
      "SELECT attendee_phone, attendee_email FROM registrations WHERE event_id = ?",
    )
      .bind(id)
      .first(),
  ).toEqual({ attendee_phone: null, attendee_email: "local@example.test" });
  expect(await createRegistrationSubmitter()(id, values)).toMatchObject({
    status: "error",
    error: {
      code: "REGISTRATION_EXISTS",
      fields: { attendeeEmail: expect.any(String) },
    },
  });
  expect(
    await env.DB.prepare(
      "SELECT current_registrations FROM events WHERE id = ?",
    )
      .bind(id)
      .first(),
  ).toEqual({ current_registrations: 1 });
});

it("handles capacity being exhausted after opening the form", async () => {
  await seed("published", 1);
  expect((await createRegistrationSubmitter()(id, values)).status).toBe(
    "success",
  );
  expect(
    await createRegistrationSubmitter()(id, {
      ...values,
      attendeeEmail: "second@example.test",
    }),
  ).toMatchObject({
    status: "error",
    error: { code: "EVENT_FULL", blocked: true },
  });
});

it("handles an event closed after opening the form", async () => {
  await seed("draft");
  expect(await createRegistrationSubmitter()(id, values)).toMatchObject({
    status: "error",
    error: { code: "EVENT_NOT_OPEN", blocked: true },
  });
});
