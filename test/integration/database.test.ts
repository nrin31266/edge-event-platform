import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

describe("local D1 test environment", () => {
  it("applies the Event Platform migrations before each test file", async () => {
    const result = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'events'",
    ).first<{ name: string }>();

    expect(result).toEqual({ name: "events" });
  });
});
