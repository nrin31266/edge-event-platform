import { env, exports } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => vi.restoreAllMocks());

describe("API error contract", () => {
  it("distinguishes malformed JSON from invalid fields without echoing input", async () => {
    const request = (body: string) =>
      exports.default.fetch(
        "https://example.test/api/events/missing/register",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        },
      );
    const malformed = await request("{");
    expect(malformed.status).toBe(400);
    await expect(malformed.json()).resolves.toEqual({
      error: { code: "INVALID_JSON", message: expect.any(String) },
    });
    const invalid = await request(
      JSON.stringify({
        attendeeName: "  ",
        attendeeEmail: "sensitive-invalid-email",
      }),
    );
    expect(invalid.status).toBe(400);
    expect(invalid.headers.get("Content-Type")).toContain("application/json");
    const body = await invalid.json();
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: expect.any(String),
        details: [
          { path: "attendeeName", message: expect.any(String) },
          { path: "attendeeEmail", message: expect.any(String) },
        ],
      },
    });
    expect(JSON.stringify(body)).not.toContain("sensitive-invalid-email");
  });

  it("returns a JSON error for unknown API routes", async () => {
    const response = await exports.default.fetch(
      "https://example.test/api/does-not-exist",
    );
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: { code: "NOT_FOUND", message: expect.any(String) },
    });
  });

  it("returns a safe JSON error for unexpected database failures", async () => {
    vi.spyOn(env.DB, "prepare").mockImplementation(() => {
      throw new Error("private database credentials");
    });
    const response = await exports.default.fetch(
      "https://example.test/api/events",
    );
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: {
        code: "INTERNAL_ERROR",
        message: expect.not.stringContaining("private"),
      },
    });
  });

  it("uses the app error contract for protected routes and the native auth shape for signup", async () => {
    const protectedResponse = await exports.default.fetch(
      "https://example.test/api/admin/events",
    );
    expect(protectedResponse.status).toBe(401);
    await expect(protectedResponse.json()).resolves.toMatchObject({
      error: { code: "UNAUTHENTICATED" },
    });
    const signup = await exports.default.fetch(
      "https://example.test/api/auth/sign-up/email",
      { method: "POST" },
    );
    expect(signup.status).toBe(403);
    await expect(signup.json()).resolves.toEqual({
      code: "EMAIL_PASSWORD_SIGN_UP_DISABLED",
      message: expect.any(String),
    });
  });
});
