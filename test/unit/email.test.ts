import { afterEach, describe, expect, it, vi } from "vitest";
import { sendTicketConfirmationEmail } from "../../src/worker/services/email";

const emailParams = {
  to: "attendee@example.test",
  attendeeName: "Sensitive Attendee",
  eventTitle: "Private Event",
  ticketCode: "EVT-SECRET",
  claimUrl: "https://example.test/ticket/EVT-SECRET?token=tkn_secret",
  startTime: 0,
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("sendTicketConfirmationEmail", () => {
  it("logs only a non-sensitive event when email delivery is simulated", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);

    const result = await sendTicketConfirmationEmail(emailParams, undefined);

    expect(result).toEqual({ success: true, simulated: true });
    expect(info).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({ event: "ticket_email_simulated" }),
    );
  });

  it("logs only the HTTP status when Resend rejects a request", async () => {
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(new Response("token=tkn_secret", { status: 502 })),
    );

    const result = await sendTicketConfirmationEmail(
      emailParams,
      "test-api-key",
    );

    expect(result).toEqual({ success: false });
    expect(error).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({ event: "ticket_email_delivery_failed", status: 502 }),
    );
  });

  it("logs only a non-sensitive event when Resend throws", async () => {
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("delivery failed")),
    );

    const result = await sendTicketConfirmationEmail(
      emailParams,
      "test-api-key",
    );

    expect(result).toEqual({ success: false });
    expect(error).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({ event: "ticket_email_delivery_failed" }),
    );
  });
});
