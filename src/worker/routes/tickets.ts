import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { getDb, registrations, events } from "../db";
import { sha256Hex } from "../utils/crypto";
import type { TicketClaimData } from "../../shared/types/api";

export const ticketRoutes = new Hono<{ Bindings: Env }>();

// [PUBLIC] GET /api/tickets/:ticketCode?token=tkn_...
// Phục vụ Bước 4 & Bước 5: Xem lại vé an toàn qua Secret Link

ticketRoutes.get("/:ticketCode", async (c) => {
  const ticketCode = c.req.param("ticketCode");
  const token = c.req.query("token");

  if (!token) {
    return c.json(
      {
        success: false,
        error: "Yêu cầu mã xác thực bí mật (token) để xem vé",
      },
      400,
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
      },
    })
    .from(registrations)
    .innerJoin(events, eq(registrations.eventId, events.id))
    .where(
      and(
        eq(registrations.ticketCode, ticketCode),
        eq(registrations.qrTokenHash, tokenHash),
      ),
    )
    .limit(1);

  if (result.length === 0) {
    return c.json(
      {
        success: false,
        error: "Không tìm thấy vé hoặc mã xác thực không hợp lệ",
      },
      404,
    );
  }

  const ticket = result[0];
  return c.json({
    success: true,
    data: {
      ...ticket,
      qrToken: token, // Trả lại token để Frontend có thể trực tiếp render QR nếu cần
    } satisfies TicketClaimData,
  });
});
