import { z } from "zod";
import type { TicketClaimData } from "../../../shared/types/api";
import { checkinSchema } from "../../../shared/schemas/checkin";

const timestamp = z
  .number()
  .int()
  .refine((value) => !Number.isNaN(new Date(value).getTime()));
const ticketSchema: z.ZodType<TicketClaimData> = z.object({
  id: z.string().min(1),
  ticketCode: z.string().min(1),
  attendeeName: z.string(),
  attendeeEmail: z.string().email(),
  status: z.enum(["confirmed", "checked_in", "cancelled"]),
  checkedInAt: timestamp.nullable(),
  createdAt: timestamp,
  event: z.object({
    id: z.string().min(1),
    title: z.string(),
    slug: z.string(),
    location: z.string(),
    startTime: timestamp,
    endTime: timestamp,
    status: z.enum(["draft", "published", "completed", "cancelled"]),
    deletedAt: timestamp.nullable().optional(),
  }),
  qrToken: checkinSchema.shape.rawToken,
});
type ErrorCode = "MISSING_TOKEN" | "INVALID_TICKET" | "API_ERROR";
export class TicketApiError extends Error {
  readonly retryable: boolean;
  constructor(readonly code: ErrorCode) {
    super(
      code === "MISSING_TOKEN"
        ? "Link vé thiếu mã xác thực. Hãy mở đầy đủ link bí mật đã lưu khi đăng ký."
        : code === "INVALID_TICKET"
          ? "Vé không tồn tại hoặc link xác thực không hợp lệ. Hãy kiểm tra lại link vé đã lưu."
          : "Không thể tải vé lúc này. Vui lòng kiểm tra kết nối và thử lại.",
    );
    this.retryable = code === "API_ERROR";
  }
}
export async function fetchTicket(
  ticketCode: string,
  token: string,
  signal: AbortSignal,
): Promise<TicketClaimData> {
  if (!token) throw new TicketApiError("MISSING_TOKEN");
  try {
    const query = new URLSearchParams({ token });
    const options = {
      signal,
      headers: { Accept: "application/json" },
      cache: "no-store" as const,
      credentials: "omit" as const,
      redirect: "manual" as const,
      referrerPolicy: "no-referrer" as const,
    };
    const response = await fetch(
      `/api/tickets/${encodeURIComponent(ticketCode)}?${query}`,
      options,
    );
    if ([400, 401, 403, 404].includes(response.status))
      throw new TicketApiError("INVALID_TICKET");
    if (response.status !== 200) throw new TicketApiError("API_ERROR");
    const body: unknown = await response.json();
    const parsed = ticketSchema.safeParse(body);
    if (
      !parsed.success ||
      parsed.data.ticketCode !== ticketCode ||
      parsed.data.qrToken !== token
    )
      throw new TicketApiError("API_ERROR");
    return parsed.data;
  } catch (error: unknown) {
    // Native network/parse errors may contain request URLs. Never surface or log them.
    if (error instanceof TicketApiError) throw error;
    throw new TicketApiError("API_ERROR");
  }
}

export async function cancelTicket(ticket: TicketClaimData): Promise<void> {
  const response = await fetch(
    `/api/events/${encodeURIComponent(ticket.event.id)}/cancel-registration`,
    {
      method: "POST",
      cache: "no-store",
      credentials: "omit",
      redirect: "manual",
      referrerPolicy: "no-referrer",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        attendeeEmail: ticket.attendeeEmail,
        ticketCode: ticket.ticketCode,
      }),
    },
  );
  if (response.status !== 204)
    throw new Error(
      "Chưa thể xác nhận hủy vé. Hãy kiểm tra trạng thái mới nhất.",
    );
}
