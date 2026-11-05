import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

describe("Worker integration", () => {
  it("serves the D1 health endpoint against the migrated test database", async () => {
    const response = await exports.default.fetch(
      "https://example.test/api/health/db",
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      status: "healthy",
      d1: { is_alive: 1 },
    });
  });
});
