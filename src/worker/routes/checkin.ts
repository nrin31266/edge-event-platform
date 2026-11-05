import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { getDb, registrations, checkinLogs } from "../db";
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

    const body = await c.req.json().catch(() => null);
    const parsed = checkinSchema.safeParse(body);

    if (!parsed.success) {
      return c.json(
        {
          success: false,
          error: "Dữ liệu yêu cầu check-in không hợp lệ",
          details: parsed.error.format(),
        },
        400,
      );
    }

    const { rawToken, eventId } = parsed.data;
    const tokenHash = await sha256Hex(rawToken);
    const now = Date.now();

    // BƯỚC 1: Thực thi câu UPDATE có điều kiện khắt khe
    const successLogId = `chk_${crypto.randomUUID().slice(0, 8)}`;
    let checkinChanged = false;

    try {
      const [updateResult] = await c.env.DB.batch([
        c.env.DB.prepare(`
            UPDATE registrations
            SET
              status = 'checked_in',
              checked_in_at = ?,
              checked_in_by = ?,
              updated_at = ?
            WHERE qr_token_hash = ?
              AND status = 'confirmed'
              AND event_id IN (SELECT id FROM events WHERE id = ? AND status = 'published')
          `).bind(now, staffId, now, tokenHash, eventId),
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
      checkinChanged = updateResult.meta.changes === 1;
    } catch {
      console.error(JSON.stringify({ event: "checkin_transaction_failed" }));
      return c.json(
        { success: false, error: "Không thể hoàn tất check-in" },
        500,
      );
    }

    // BƯỚC 2: Phân nhánh dựa trên kết quả thay đổi thực tế
    if (checkinChanged) {
      // Tìm thông tin vé vừa check-in để lấy registrationId
      const regResult = await db
        .select({
          id: registrations.id,
          attendeeName: registrations.attendeeName,
          ticketCode: registrations.ticketCode,
        })
        .from(registrations)
        .where(eq(registrations.qrTokenHash, tokenHash))
        .limit(1);

      const reg = regResult[0];
      // Ghi log kiểm toán THÀNH CÔNG
      return c.json({
        success: true,
        message: "Check-in thành công!",
        data: {
          ticketCode: reg?.ticketCode,
          attendeeName: reg?.attendeeName,
          checkedInAt: now,
        },
      });
    }

    // NẾU changes === 0: Tra cứu lý do cụ thể và ghi log tương ứng
    const regList = await db
      .select({
        id: registrations.id,
        eventId: registrations.eventId,
        status: registrations.status,
        checkedInAt: registrations.checkedInAt,
        ticketCode: registrations.ticketCode,
      })
      .from(registrations)
      .where(eq(registrations.qrTokenHash, tokenHash))
      .limit(1);

    const logId = `chk_${crypto.randomUUID().slice(0, 8)}`;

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
      return c.json(
        {
          success: false,
          scanResult: "invalid_token",
          error: "Mã vé không tồn tại trong hệ thống",
        },
        404,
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
      return c.json(
        {
          success: false,
          scanResult: "event_mismatch",
          error: "Vé này thuộc về một sự kiện khác",
        },
        400,
      );
    }

    if (existingTicket.status === "checked_in") {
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
      return c.json(
        {
          success: false,
          scanResult: "already_used",
          error: `Vé đã được sử dụng trước đó lúc ${new Date(existingTicket.checkedInAt || 0).toLocaleTimeString("vi-VN")}`,
        },
        409,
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

    return c.json(
      {
        success: false,
        scanResult,
        error:
          existingTicket.status === "cancelled"
            ? "Vé này đã bị hủy từ trước"
            : "Sự kiện hiện không ở trạng thái mở tiếp đón",
      },
      400,
    );
  },
);
