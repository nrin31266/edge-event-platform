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

  it("escapes attendee and event text before sending HTML to Resend", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ id: "email_123" }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendTicketConfirmationEmail(
      {
        ...emailParams,
        attendeeName: '<a href="https://evil.test">Verify account</a>',
        eventTitle: "Summer <Launch> & Friends",
      },
      "test-api-key",
    );

    expect(result).toEqual({ success: true, id: "email_123" });

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const email = JSON.parse(String(request.body)) as {
      subject: string;
      html: string;
    };
    expect(email.html).toContain(
      "&lt;a href=&quot;https://evil.test&quot;&gt;Verify account&lt;/a&gt;",
    );
    expect(email.html).not.toContain('<a href="https://evil.test">');
    expect(email.html).toContain("Summer &lt;Launch&gt; &amp; Friends");
    expect(email.subject).toContain("Summer <Launch> & Friends");
  });
});
