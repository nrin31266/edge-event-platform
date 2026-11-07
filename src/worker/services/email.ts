import { renderTicketEmail } from "./ticket-email";

export interface TicketEmailParams {
  to: string;
  attendeeName: string;
  eventTitle: string;
  ticketCode: string;
  claimUrl: string;
  startTime: number;
  endTime?: number;
  location?: string;
}

export async function sendTicketConfirmationEmail(
  params: TicketEmailParams,
  brevoApiKey?: string,
  brevoFromEmail?: string,
): Promise<{ success: boolean; simulated?: boolean; id?: string }> {
  const { to, attendeeName, eventTitle, ticketCode } = params;

  if (!brevoApiKey) {
    console.info(JSON.stringify({ event: "ticket_email_simulated" }));
    return { success: true, simulated: true };
  }

  if (!brevoFromEmail) {
    console.error(JSON.stringify({ event: "ticket_email_sender_missing" }));
    return { success: false };
  }

  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: "Edge Event", email: brevoFromEmail },
        to: [{ email: to, name: attendeeName }],
        subject: `[Vé Tham Gia] ${eventTitle} - Mã vé: ${ticketCode}`,
        ...renderTicketEmail(params),
      }),
    });

    if (!response.ok) {
      console.error(
        JSON.stringify({
          event: "ticket_email_delivery_failed",
          status: response.status,
        }),
      );
      return { success: false };
    }

    const data: unknown = await response.json();
    if (
      typeof data !== "object" ||
      data === null ||
      !("messageId" in data) ||
      typeof data.messageId !== "string" ||
      !data.messageId
    ) {
      throw new Error("Invalid email response");
    }
    return { success: true, id: data.messageId };
  } catch {
    console.error(JSON.stringify({ event: "ticket_email_delivery_failed" }));
    return { success: false };
  }
}
