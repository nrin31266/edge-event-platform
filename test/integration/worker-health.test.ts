import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => vi.restoreAllMocks());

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

  it("does not expose D1 errors from the health endpoint", async () => {
    vi.spyOn(env.DB, "prepare").mockImplementation(() => {
      throw new Error("internal D1 connection detail");
    });

    const response = await exports.default.fetch(
      "https://example.test/api/health/db",
    );

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: {
        code: "INTERNAL_ERROR",
        message: "Database health check failed",
      },
    });
  });
});
