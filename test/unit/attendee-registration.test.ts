import { afterEach, describe, expect, it, vi } from "vitest";
import { createRegistrationSubmitter } from "../../src/react-app/features/registration/submit-registration";
import { parseEventRoute } from "../../src/react-app/features/events/navigation";

const values = {
  attendeeName: "  Nguyễn Văn An  ",
  attendeeEmail: " AN@EXAMPLE.TEST ",
  attendeePhone: "",
};
const issued = {
  registrationId: "reg_test",
  ticketCode: "EVT-TEST",
  rawToken: "test-only-secret",
  claimUrl: "https://example.test/ticket/EVT-TEST?token=test-only-secret",
  attendeeName: "Nguyễn Văn An",
  attendeeEmail: "an@example.test",
  eventTitle: "Cloud Summit",
  startTime: 1800000000000,
};
afterEach(() => vi.restoreAllMocks());

it("opens a reloadable registration URL and preserves page context", () => {
  expect(
    parseEventRoute(
      new URL("https://example.test/events/cloud-summit/register?page=2"),
    ),
  ).toEqual({ kind: "registration", slug: "cloud-summit", page: 2 });
});

describe("registration submission", () => {
  it("normalizes with the shared schema, omits a blank phone and retains no separate rawToken", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json(issued, { status: 201 }));
    const result = await createRegistrationSubmitter()("event-id", values);
    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.receipt).toMatchObject({
      attendeeName: "Nguyễn Văn An",
      ticketCode: "EVT-TEST",
      claimUrl: issued.claimUrl,
    });
    expect(result.receipt).not.toHaveProperty("rawToken");
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/events/event-id/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          attendeeName: "Nguyễn Văn An",
          attendeeEmail: "an@example.test",
        }),
      }),
    );
  });

  it.each([
    { ...values, attendeeName: " " },
    { ...values, attendeeEmail: "" },
    { ...values, attendeeEmail: "invalid" },
    { ...values, attendeePhone: "abc123" },
  ])("rejects invalid fields without sending a request: %j", async (input) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const result = await createRegistrationSubmitter()("event-id", input);
    expect(result.status).toBe("invalid");
    if (result.status === "invalid")
      expect(Object.keys(result.fields).length).toBeGreaterThan(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends a valid optional phone", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json(issued, { status: 201 }));
    await createRegistrationSubmitter()("event-id", {
      ...values,
      attendeePhone: "+84 912345678",
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify({
          attendeeName: "Nguyễn Văn An",
          attendeeEmail: "an@example.test",
          attendeePhone: "+84 912345678",
        }),
      }),
    );
  });

  it("blocks simultaneous submissions and further submissions after success", async () => {
    let resolveResponse!: (response: Response) => void;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveResponse = resolve;
        }),
    );
    const submit = createRegistrationSubmitter();
    const first = submit("event-id", values);
    expect(await submit("event-id", values)).toEqual({ status: "ignored" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    resolveResponse(Response.json(issued, { status: 201 }));
    expect((await first).status).toBe("success");
    expect(await submit("event-id", values)).toEqual({ status: "ignored" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["REGISTRATION_EXISTS", 409, false],
    ["EVENT_FULL", 409, true],
    ["EVENT_NOT_OPEN", 400, true],
    ["NOT_FOUND", 404, true],
    ["INTERNAL_ERROR", 500, false],
  ] as const)(
    "handles %s without treating it as a successful ticket",
    async (code, status, blocked) => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        Response.json(
          { error: { code, message: "Backend message" } },
          { status },
        ),
      );
      expect(
        await createRegistrationSubmitter()("event-id", values),
      ).toMatchObject({ status: "error", error: { code, blocked } });
    },
  );

  it("maps backend validation paths to fields and allows a corrected attempt", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        Response.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "Dữ liệu không hợp lệ",
              details: [
                {
                  path: "attendeeEmail",
                  message: "Email không đúng định dạng",
                },
              ],
            },
          },
          { status: 400 },
        ),
      )
      .mockResolvedValueOnce(Response.json(issued, { status: 201 }));
    const submit = createRegistrationSubmitter();
    expect(await submit("event-id", values)).toMatchObject({
      status: "error",
      error: { fields: { attendeeEmail: "Email không đúng định dạng" } },
    });
    expect((await submit("event-id", values)).status).toBe("success");
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("handles network failure and releases the submission lock", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new TypeError("Network unavailable"))
      .mockResolvedValueOnce(Response.json(issued, { status: 201 }));
    const submit = createRegistrationSubmitter();
    expect(await submit("event-id", values)).toMatchObject({
      status: "error",
      error: { code: "NETWORK_ERROR" },
    });
    expect((await submit("event-id", values)).status).toBe("success");
  });

  it.each([
    [200, issued],
    [201, { data: issued }],
    [201, { ...issued, claimUrl: "javascript:alert(1)" }],
    [201, { ...issued, claimUrl: "https://example.test/not-a-ticket" }],
  ])(
    "does not claim success for unexpected status or unsafe receipt: %s",
    async (status, body) => {
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        Response.json(body, { status }),
      );
      expect(
        await createRegistrationSubmitter()("event-id", values),
      ).toMatchObject({ status: "error", error: { code: "UNCONFIRMED" } });
    },
  );
});
