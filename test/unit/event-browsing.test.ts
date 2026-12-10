import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchEvent,
  fetchEvents,
} from "../../src/react-app/features/events/api";
import {
  formatEventDate,
  formatEventTime,
  formatEventSchedule,
} from "../../src/react-app/features/events/format";
import {
  parseEventRoute,
  eventContextSearch,
} from "../../src/react-app/features/events/navigation";

const event = {
  id: "event-1",
  title: "Cloud Summit",
  slug: "cloud-summit",
  description: null,
  location: "Hall A",
  startTime: 1793928600000,
  endTime: 1793935800000,
  maxCapacity: 100,
  currentRegistrations: 100,
  remainingSpots: 0,
  isFull: true,
  createdAt: 1793842200000,
};

afterEach(() => vi.restoreAllMocks());

describe("event API boundary", () => {
  it("reads events, not items, and preserves null descriptions and full capacity", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        events: [event],
        pagination: { page: 2, limit: 10, total: 11, totalPages: 2 },
      }),
    );
    const result = await fetchEvents(2, new AbortController().signal);
    expect(result.events[0]).toEqual(event);
    expect(result.pagination).toEqual({
      page: 2,
      limit: 10,
      total: 11,
      totalPages: 2,
    });
    expect(fetch).toHaveBeenCalledWith(
      "/api/events?page=2&limit=10",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("accepts the direct detail object", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(event));
    expect(
      await fetchEvent("cloud-summit", new AbortController().signal),
    ).toEqual(event);
    expect(fetch).toHaveBeenCalledWith(
      "/api/events/cloud-summit",
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it("distinguishes a missing event from a server failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 404 }),
    );
    await expect(
      fetchEvent("missing", new AbortController().signal),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("does not render a wrapped or malformed success payload as an event", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ event }));
    await expect(
      fetchEvent("cloud-summit", new AbortController().signal),
    ).rejects.toMatchObject({ name: "ZodError" });
  });

  it("rejects items and invalid timestamps rather than crashing during rendering", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({ items: [], pagination: {} }),
    );
    await expect(
      fetchEvents(1, new AbortController().signal),
    ).rejects.toMatchObject({ name: "ZodError" });
    vi.mocked(fetch).mockResolvedValue(
      Response.json({ ...event, startTime: 1e20 }),
    );
    await expect(
      fetchEvent("cloud-summit", new AbortController().signal),
    ).rejects.toMatchObject({ name: "ZodError" });
  });

  it("accepts an empty page and rejects non-success responses", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({
        events: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
      }),
    );
    expect((await fetchEvents(1, new AbortController().signal)).events).toEqual(
      [],
    );
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 503 }));
    await expect(
      fetchEvents(1, new AbortController().signal),
    ).rejects.toMatchObject({ status: 503 });
  });
});

describe("native event URLs", () => {
  it.each(["/", "/events", "/events/"])("opens the list at %s", (path) => {
    expect(parseEventRoute(new URL(path, "https://example.test"))).toEqual({
      kind: "list",
      page: 1,
    });
  });
  it("preserves list page context for detail and back links", () => {
    expect(
      parseEventRoute(
        new URL("https://example.test/events/cloud-summit?page=2"),
      ),
    ).toEqual({ kind: "detail", slug: "cloud-summit", page: 2 });
  });
  it.each(["0", "-1", "1.2", "abc", "1e2", "9999999999999999999999"])(
    "normalizes invalid page %s before fetching",
    (page) => {
      expect(
        parseEventRoute(new URL(`https://example.test/events?page=${page}`)),
      ).toEqual({ kind: "list", page: 1 });
    },
  );
  it.each(["/other", "/events/a/b", "/events/%E0%A4%A"])(
    "shows not found for %s",
    (path) => {
      expect(parseEventRoute(new URL(path, "https://example.test"))).toEqual({
        kind: "not-found",
      });
    },
  );
});

it("formats Unix milliseconds in Vietnam time, including a UTC day boundary", () => {
  const timestamp = Date.UTC(2026, 10, 5, 23, 30);
  expect(formatEventDate(timestamp)).toBe("06/11/2026");
  expect(formatEventTime(timestamp)).toBe("06:30");
});

it("shows only the date or dates for a whole-day schedule", () => {
  const start = Date.parse("2026-12-15T00:00:00+07:00");
  expect(
    formatEventSchedule(start, Date.parse("2026-12-15T23:59:00+07:00")),
  ).toBe("15/12/2026");
  expect(
    formatEventSchedule(start, Date.parse("2026-12-16T23:59:00+07:00")),
  ).toBe("15/12/2026 – 16/12/2026");
});

it("retains only event discovery context in native detail and registration links", () => {
  expect(eventContextSearch(3, "?q=Hall+A&time=upcoming&token=private")).toBe(
    "?page=3&q=Hall+A&time=upcoming",
  );
  expect(eventContextSearch(1, "")).toBe("?page=1");
});

it("keeps list mode in event links and formats a schedule without repeating the same date", () => {
  expect(eventContextSearch(2, "?q=Cloud&view=list&token=secret")).toBe(
    "?page=2&q=Cloud&view=list",
  );
  expect(
    formatEventSchedule(Date.UTC(2026, 10, 8, 1), Date.UTC(2026, 10, 8, 3)),
  ).toBe("08/11/2026 · 08:00 – 10:00");
  expect(
    formatEventSchedule(Date.UTC(2026, 10, 8, 16), Date.UTC(2026, 10, 8, 18)),
  ).toBe("08/11/2026 · 23:00 – 09/11/2026 · 01:00");
});
