export interface TicketEmailParams {
  to: string;
  attendeeName: string;
  eventTitle: string;
  ticketCode: string;
  claimUrl: string;
  startTime: number;
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character,
  );
}

export async function sendTicketConfirmationEmail(
  params: TicketEmailParams,
  brevoApiKey?: string,
  brevoFromEmail?: string,
): Promise<{ success: boolean; simulated?: boolean; id?: string }> {
  const { to, attendeeName, eventTitle, ticketCode, claimUrl, startTime } =
    params;

  if (!brevoApiKey) {
    console.info(JSON.stringify({ event: "ticket_email_simulated" }));
    return { success: true, simulated: true };
  }

  if (!brevoFromEmail) {
    console.error(JSON.stringify({ event: "ticket_email_sender_missing" }));
    return { success: false };
  }

  try {
    const escapedAttendeeName = escapeHtml(attendeeName);
    const escapedEventTitle = escapeHtml(eventTitle);
    const escapedTicketCode = escapeHtml(ticketCode);
    const escapedClaimUrl = escapeHtml(claimUrl);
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
        htmlContent: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h2 style="color: #2563eb;">Xác nhận Đăng ký Sự kiện Thành công!</h2>
            <p>Xin chào <strong>${escapedAttendeeName}</strong>,</p>
            <p>Bạn đã đăng ký thành công vé tham dự sự kiện <strong>${escapedEventTitle}</strong>.</p>
            <div style="background-color: #f8fafc; padding: 16px; border-radius: 6px; margin: 20px 0;">
              <p style="margin: 4px 0;"><strong>Mã vé:</strong> <span style="font-size: 18px; font-weight: bold; color: #1e293b;">${escapedTicketCode}</span></p>
              <p style="margin: 4px 0;"><strong>Thời gian:</strong> ${new Date(startTime).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p>
            </div>
            <p>Vui lòng nhấp vào liên kết bên dưới để xem vé và quét mã QR tại bàn tiếp đón:</p>
            <p style="text-align: center; margin: 30px 0;">
              <a href="${escapedClaimUrl}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                Xem và Tải Vé QR
              </a>
            </p>
            <p style="color: #64748b; font-size: 12px;">Đường link này chứa mã xác thực bảo mật duy nhất của bạn. Bạn có thể mở lại bất cứ lúc nào mà không cần đăng nhập.</p>
          </div>
        `,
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
