import { apiError, parseJson } from "../utils/http";
import { Hono } from "hono";
import { and, eq, isNull, notLike } from "drizzle-orm";
import { getDb, registrations, checkinLogs, events, eventStaff } from "../db";
import { sha256Hex } from "../utils/crypto";
import { authMiddleware, requireRole } from "../middlewares/auth";
import { checkinSchema } from "../../shared/schemas/checkin";
import type { AppEnv } from "../types";

export const checkinRoutes = new Hono<AppEnv>();

// [STAFF / ADMIN] POST /api/check-in - Soát vé và ghi log kiểm toán
// Bảo mật: Bắt buộc đăng nhập Staff/Admin. staffId được trích xuất từ phiên (c.get("user").id), tuyệt đối không nhận từ client.
checkinRoutes.post(
  "/",
  authMiddleware,
  requireRole(["admin", "staff"]),
  async (c) => {
    const db = getDb(c.env.DB);
    const user = c.get("user");
    const staffId = user.id; // Định danh nhân viên an toàn từ phiên xác thực

    const parsed = await parseJson(c, checkinSchema);

    const { rawToken, eventId } = parsed;
    const isAssigned = async () =>
      user.role === "admin" ||
      (
        await db
          .select({ id: eventStaff.staffId })
          .from(eventStaff)
          .where(
            and(
              eq(eventStaff.staffId, staffId),
              eq(eventStaff.eventId, eventId),
            ),
          )
          .limit(1)
      ).length > 0;
    if (!(await isAssigned()))
      return apiError(
        c,
        403,
        "FORBIDDEN",
        "Bạn chưa được phân công hoặc quyền đã bị gỡ",
      );
    const tokenHash = await sha256Hex(rawToken);
    const now = Date.now();

    // BƯỚC 1: Thực thi câu UPDATE có điều kiện khắt khe
    const successLogId = `chk_${crypto.randomUUID()}`;

    try {
      const [updateResult] = await c.env.DB.batch<{
        ticketCode: string;
        attendeeName: string;
      }>([
        c.env.DB.prepare(`
            UPDATE registrations
            SET
              status = 'checked_in',
              checked_in_at = ?,
              checked_in_by = ?,
              updated_at = ?
            WHERE qr_token_hash = ?
              AND status = 'confirmed'
              AND id NOT LIKE 'demo-reg-%'
              AND checked_in_at IS NULL
              AND event_id IN (SELECT id FROM events WHERE id = ? AND status = 'published' AND deleted_at IS NULL)
              AND (? = 'admin' OR EXISTS (SELECT 1 FROM event_staff WHERE event_staff.event_id = registrations.event_id AND event_staff.staff_id = ?))
            RETURNING ticket_code AS ticketCode, attendee_name AS attendeeName
          `).bind(now, staffId, now, tokenHash, eventId, user.role, staffId),
        c.env.DB.prepare(`
            INSERT INTO checkin_logs (
              id, event_id, registration_id, scanned_hash, staff_id, scan_result, scanned_at
            )
            SELECT ?, ?, id, ?, ?, 'success', ?
            FROM registrations
            WHERE qr_token_hash = ?
              AND event_id = ?
              AND status = 'checked_in'
              AND changes() = 1
            `).bind(
          successLogId,
          eventId,
          tokenHash,
          staffId,
          now,
          tokenHash,
          eventId,
        ),
      ]);
      const checkedIn = updateResult.results[0];
      if (checkedIn) return c.json({ ...checkedIn, checkedInAt: now });
    } catch {
      console.error(JSON.stringify({ event: "checkin_transaction_failed" }));
      return apiError(c, 500, "INTERNAL_ERROR", "Không thể hoàn tất check-in");
    }

    if (!(await isAssigned()))
      return apiError(
        c,
        403,
        "FORBIDDEN",
        "Phân công đã bị gỡ. Hãy chọn sự kiện khác.",
      );
    // Audit rows require an existing event, including scans with an invalid token.
    const [event] = await db
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.id, eventId), isNull(events.deletedAt)))
      .limit(1);
    if (!event) {
      return apiError(c, 404, "NOT_FOUND", "Sự kiện không tồn tại");
    }

    // NẾU changes === 0: Tra cứu lý do cụ thể và ghi log tương ứng
    const regList = await db
      .select({
        id: registrations.id,
        eventId: registrations.eventId,
        status: registrations.status,
        checkedInAt: registrations.checkedInAt,
      })
      .from(registrations)
      .where(
        and(
          eq(registrations.qrTokenHash, tokenHash),
          notLike(registrations.id, "demo-reg-%"),
        ),
      )
      .limit(1);

    const logId = `chk_${crypto.randomUUID()}`;

    if (regList.length === 0) {
      // Không tìm thấy mã hash
      await db.insert(checkinLogs).values({
        id: logId,
        eventId,
        registrationId: null,
        scannedHash: tokenHash,
        staffId,
        scanResult: "invalid_token",
        scannedAt: now,
      });
      return apiError(
        c,
        404,
        "TICKET_INVALID",
        "Mã vé không tồn tại trong hệ thống",
      );
    }

    const existingTicket = regList[0];

    if (existingTicket.eventId !== eventId) {
      // Vé của sự kiện khác
      await db.insert(checkinLogs).values({
        id: logId,
        eventId,
        registrationId: existingTicket.id,
        scannedHash: tokenHash,
        staffId,
        scanResult: "event_mismatch",
        scannedAt: now,
      });
      return apiError(
        c,
        400,
        "TICKET_EVENT_MISMATCH",
        "Vé này thuộc về một sự kiện khác",
      );
    }

    if (
      existingTicket.status === "checked_in" ||
      (existingTicket.status === "confirmed" &&
        existingTicket.checkedInAt !== null)
    ) {
      // Vé đã dùng trước đó
      await db.insert(checkinLogs).values({
        id: logId,
        eventId,
        registrationId: existingTicket.id,
        scannedHash: tokenHash,
        staffId,
        scanResult: "already_used",
        scannedAt: now,
      });
      return apiError(
        c,
        409,
        "TICKET_ALREADY_USED",
        "Vé đã được sử dụng trước đó",
      );
    }

    // Vé bị cancelled hoặc sự kiện không published
    const scanResult =
      existingTicket.status === "cancelled"
        ? "invalid_token"
        : "event_mismatch";
    await db.insert(checkinLogs).values({
      id: logId,
      eventId,
      registrationId: existingTicket.id,
      scannedHash: tokenHash,
      staffId,
      scanResult,
      scannedAt: now,
    });

    return apiError(
      c,
      400,
      existingTicket.status === "cancelled"
        ? "TICKET_CANCELLED"
        : "EVENT_NOT_OPEN",
      existingTicket.status === "cancelled"
        ? "Vé này đã bị hủy từ trước"
        : "Sự kiện hiện không ở trạng thái mở tiếp đón",
    );
  },
);
