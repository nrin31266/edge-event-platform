import { apiError } from "../utils/http";
import { Hono } from "hono";
import { eq, and, notLike } from "drizzle-orm";
import { getDb, registrations, events } from "../db";
import { sha256Hex } from "../utils/crypto";
import type { TicketClaimData } from "../../shared/types/api";

export const ticketRoutes = new Hono<{ Bindings: Env }>();

// [PUBLIC] GET /api/tickets/:ticketCode?token=tkn_...
// Phục vụ Bước 4 & Bước 5: Xem lại vé an toàn qua Secret Link

ticketRoutes.get("/:ticketCode", async (c) => {
  c.header("Cache-Control", "no-store");
  const ticketCode = c.req.param("ticketCode");
  const token = c.req.query("token");

  if (!token) {
    return apiError(
      c,
      400,
      "VALIDATION_ERROR",
      "Yêu cầu mã xác thực bí mật (token) để xem vé",
    );
  }

  const tokenHash = await sha256Hex(token);
  const db = getDb(c.env.DB);

  // Truy vấn vé kết hợp thông tin sự kiện
  const result = await db
    .select({
      id: registrations.id,
      ticketCode: registrations.ticketCode,
      attendeeName: registrations.attendeeName,
      attendeeEmail: registrations.attendeeEmail,
      status: registrations.status,
      checkedInAt: registrations.checkedInAt,
      createdAt: registrations.createdAt,
      event: {
        id: events.id,
        title: events.title,
        slug: events.slug,
        location: events.location,
        startTime: events.startTime,
        endTime: events.endTime,
        status: events.status,
        deletedAt: events.deletedAt,
      },
    })
    .from(registrations)
    .innerJoin(events, eq(registrations.eventId, events.id))
    .where(
      and(
        eq(registrations.ticketCode, ticketCode),
        eq(registrations.qrTokenHash, tokenHash),
        notLike(registrations.id, "demo-reg-%"),
      ),
    )
    .limit(1);

  if (result.length === 0) {
    return apiError(
      c,
      404,
      "TICKET_INVALID",
      "Không tìm thấy vé hoặc mã xác thực không hợp lệ",
    );
  }

  const ticket = result[0];
  return c.json({
    ...ticket,
    qrToken: token, // Trả lại token để Frontend có thể trực tiếp render QR nếu cần
  } satisfies TicketClaimData);
});
