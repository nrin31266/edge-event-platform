import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it } from "vitest";

const eventIds: string[] = [];
const now = 1_800_000_000_000;

async function seedEvent(
  id: string,
  slug: string,
  status: "draft" | "published",
) {
  eventIds.push(id);
  await env.DB.prepare(
    `INSERT INTO events (
      id, title, slug, location, start_time, end_time, max_capacity,
      current_registrations, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      "Public event visibility test",
      slug,
      "Test venue",
      now + 60_000,
      now + 120_000,
      10,
      0,
      status,
      now,
      now,
    )
    .run();
}

afterEach(async () => {
  for (const eventId of eventIds.splice(0)) {
    await env.DB.prepare("DELETE FROM events WHERE id = ?").bind(eventId).run();
  }
});

describe("public event detail", () => {
  it("does not expose an unpublished event by slug", async () => {
    const eventId = "evt_private_detail";
    const slug = "private-event-detail";
    await seedEvent(eventId, slug, "draft");

    const response = await exports.default.fetch(
      `https://example.test/api/events/${slug}`,
    );

    expect(response.status).toBe(404);
  });

  it("returns a published event by slug", async () => {
    const eventId = "evt_public_detail";
    const slug = "public-event-detail";
    await seedEvent(eventId, slug, "published");

    const response = await exports.default.fetch(
      `https://example.test/api/events/${slug}`,
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      success: true,
      data: {
        id: eventId,
        title: "Public event visibility test",
        slug,
        description: null,
        location: "Test venue",
        startTime: now + 60_000,
        endTime: now + 120_000,
        maxCapacity: 10,
        currentRegistrations: 0,
        remainingSpots: 10,
        isFull: false,
        createdAt: now,
      },
    });
  });
});

describe("public event pagination", () => {
  it("rejects non-integer page and limit parameters", async () => {
    const invalidPage = await exports.default.fetch(
      "https://example.test/api/events?page=abc",
    );
    const invalidLimit = await exports.default.fetch(
      "https://example.test/api/events?limit=1.5",
    );

    expect(invalidPage.status).toBe(400);
    expect(invalidLimit.status).toBe(400);
  });
});
