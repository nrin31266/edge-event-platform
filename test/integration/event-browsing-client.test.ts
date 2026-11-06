import { env, exports } from "cloudflare:workers";
import { afterEach, expect, it, vi } from "vitest";
import {
  fetchEvent,
  fetchEvents,
} from "../../src/react-app/features/events/api";

const eventId = "evt_browsing_client";

afterEach(async () => {
  vi.restoreAllMocks();
  await env.DB.prepare("DELETE FROM events WHERE id = ?").bind(eventId).run();
});

// Only bridge the browser's relative URL to the isolated real Worker.
// Route handlers, DTO serialization, pagination and D1 queries all run unchanged.
function connectClientToWorker() {
  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    if (typeof input !== "string")
      throw new Error("Expected a relative API URL");
    return exports.default.fetch(
      new Request(new URL(input, "https://example.test"), init),
    );
  });
}

it("consumes real Worker list and detail responses, including a full event", async () => {
  await env.DB.prepare(`INSERT INTO events (
    id, title, slug, description, location, start_time, end_time,
    max_capacity, current_registrations, status, created_at, updated_at
  ) VALUES (?, 'Browsing test', 'browsing-client-test', NULL, 'Hall A',
    1793928600000, 1793935800000, 1, 1, 'published', 1793842200000, 1793842200000)`)
    .bind(eventId)
    .run();
  connectClientToWorker();
  const signal = new AbortController().signal;
  const list = await fetchEvents(1, signal);
  expect(list.events).toHaveLength(1);
  expect(list.pagination).toEqual({
    page: 1,
    limit: 10,
    total: 1,
    totalPages: 1,
  });
  const detail = await fetchEvent("browsing-client-test", signal);
  expect(detail).toEqual(list.events[0]);
  expect(detail).toMatchObject({
    description: null,
    startTime: 1793928600000,
    isFull: true,
    remainingSpots: 0,
  });
});

it("consumes a real empty list and real detail 404", async () => {
  connectClientToWorker();
  const signal = new AbortController().signal;
  expect(await fetchEvents(1, signal)).toEqual({
    events: [],
    pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
  });
  await expect(
    fetchEvent("missing-browsing-event", signal),
  ).rejects.toMatchObject({ status: 404 });
});
