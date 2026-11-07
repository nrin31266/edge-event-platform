const baseUrl = process.env.BASE_URL ?? "http://localhost:5173";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function requestJson(path, options = {}) {
  const response = await fetch(new URL(path, baseUrl), options);
  const body = await response.json().catch(() => null);
  return { response, body };
}

console.log("Running local Event and Registration API smoke test...");

const health = await requestJson("/api/health/db");
assert(
  health.response.ok && health.body?.status === "healthy",
  "D1 health check did not return healthy.",
);

const events = await requestJson("/api/events");
const event = events.body?.events?.find(
  (event) => event.remainingSpots > 1 && event.endTime > Date.now(),
);
assert(
  event,
  "No unexpired published event with at least two free places was found. Prepare local seed data first.",
);

const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 12);
const registration = {
  attendeeName: "Local Demo",
  attendeeEmail: `local-demo-${suffix}@example.test`,
  attendeePhone: "+84901234567",
};
const registrationResult = await requestJson(
  `/api/events/${event.id}/register`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(registration),
  },
);
assert(
  registrationResult.response.status === 201,
  "Registration did not succeed.",
);
assert(
  registrationResult.body?.ticketCode,
  "Registration response did not include a ticket code.",
);

const ticket = await requestJson(
  `/api/tickets/${registrationResult.body.ticketCode}?token=${registrationResult.body.rawToken}`,
);
assert(
  ticket.response.ok &&
    ticket.body?.ticketCode === registrationResult.body.ticketCode,
  "Ticket lookup did not succeed.",
);

const duplicate = await requestJson(`/api/events/${event.id}/register`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(registration),
});
assert(
  duplicate.response.status === 409 &&
    duplicate.body?.error?.code === "REGISTRATION_EXISTS",
  "Duplicate registration was accepted.",
);

console.log(
  "Smoke test passed: D1 health, public event discovery, registration, ticket lookup, and duplicate rejection.",
);
