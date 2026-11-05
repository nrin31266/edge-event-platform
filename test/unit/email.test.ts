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
  it("sends a ticket through Brevo using the configured sender and API key", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messageId: "<ticket@brevo.test>" }), {
        status: 201,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendTicketConfirmationEmail(
      emailParams,
      "test-api-key",
      "tickets@example.test",
    );

    expect(result).toEqual({ success: true, id: "<ticket@brevo.test>" });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      "https://api.brevo.com/v3/smtp/email",
      expect.objectContaining({
        method: "POST",
        headers: {
          "api-key": "test-api-key",
          "Content-Type": "application/json",
        },
      }),
    );
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(request.body))).toEqual({
      sender: { name: "Edge Event", email: "tickets@example.test" },
      to: [{ email: emailParams.to, name: emailParams.attendeeName }],
      subject: `[Vé Tham Gia] ${emailParams.eventTitle} - Mã vé: ${emailParams.ticketCode}`,
      htmlContent: expect.stringContaining(emailParams.claimUrl),
    });
  });

  it("renders event time in Vietnam time even when the runtime uses UTC", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messageId: "email_timezone" }), {
        status: 201,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await sendTicketConfirmationEmail(
      { ...emailParams, startTime: Date.UTC(2026, 10, 6, 1, 15) },
      "test-api-key",
      "tickets@example.test",
    );
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const email = JSON.parse(String(request.body)) as { htmlContent: string };
    expect(email.htmlContent).toContain("08:15:00 6/11/2026");
  });

  it("logs only a non-sensitive event when email delivery is simulated", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendTicketConfirmationEmail(emailParams, undefined);

    expect(result).toEqual({ success: true, simulated: true });
    expect(info).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({ event: "ticket_email_simulated" }),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects live delivery without a sender instead of using a fallback address", async () => {
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendTicketConfirmationEmail(
      emailParams,
      "test-api-key",
    );

    expect(result).toEqual({ success: false });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({ event: "ticket_email_sender_missing" }),
    );
  });

  it("logs only the HTTP status when Brevo rejects a request", async () => {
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
      "tickets@example.test",
    );

    expect(result).toEqual({ success: false });
    expect(error).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({ event: "ticket_email_delivery_failed", status: 502 }),
    );
  });

  it("logs only a non-sensitive event when Brevo throws", async () => {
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
      "tickets@example.test",
    );

    expect(result).toEqual({ success: false });
    expect(error).toHaveBeenCalledExactlyOnceWith(
      JSON.stringify({ event: "ticket_email_delivery_failed" }),
    );
  });

  it.each([null, {}, { messageId: 123 }, { messageId: "" }])(
    "rejects a malformed Brevo success response: %j",
    async (body) => {
      const error = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined);
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            new Response(JSON.stringify(body), { status: 201 }),
          ),
      );

      const result = await sendTicketConfirmationEmail(
        emailParams,
        "test-api-key",
        "tickets@example.test",
      );

      expect(result).toEqual({ success: false });
      expect(error).toHaveBeenCalledExactlyOnceWith(
        JSON.stringify({ event: "ticket_email_delivery_failed" }),
      );
    },
  );

  it("escapes attendee and event text before sending HTML to Brevo", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messageId: "email_123" }), {
        status: 201,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendTicketConfirmationEmail(
      {
        ...emailParams,
        attendeeName: '<a href="https://evil.test">Verify account</a>',
        eventTitle: "Summer <Launch> & Friends",
      },
      "test-api-key",
      "tickets@example.test",
    );

    expect(result).toEqual({ success: true, id: "email_123" });

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const email = JSON.parse(String(request.body)) as {
      subject: string;
      htmlContent: string;
    };
    expect(email.htmlContent).toContain(
      "&lt;a href=&quot;https://evil.test&quot;&gt;Verify account&lt;/a&gt;",
    );
    expect(email.htmlContent).not.toContain('<a href="https://evil.test">');
    expect(email.htmlContent).toContain("Summer &lt;Launch&gt; &amp; Friends");
    expect(email.subject).toContain("Summer <Launch> & Friends");
  });
});
