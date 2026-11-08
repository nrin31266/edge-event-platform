import { Hono } from "hono";
import { and, count, eq, sql } from "drizzle-orm";
import { getDb, events, registrations, checkinLogs } from "../../db";
import type { AppEnv } from "../../types";
import { apiError } from "../../utils/http";

export const adminAnalyticsRoutes = new Hono<AppEnv>();

// [ADMIN] GET /api/admin/events/:id/analytics - Dữ liệu Analytics cho Member 4
adminAnalyticsRoutes.get("/events/:id/analytics", async (c) => {
  const db = getDb(c.env.DB);
  const eventId = c.req.param("id");

  // 1. Kiểm tra sự kiện có tồn tại không
  const eventResult = await db
    .select()
    .from(events)
    .where(eq(events.id, eventId))
    .limit(1);

  if (eventResult.length === 0) {
    return apiError(c, 404, "NOT_FOUND", "Sự kiện không tồn tại");
  }

  const event = eventResult[0];

  // 2. Thống kê tổng quan (Summary Cards)
  // Đếm số người đã check-in thực tế
  const checkedInResult = await db
    .select({ total: count() })
    .from(registrations)
    .where(
      and(
        eq(registrations.eventId, eventId),
        eq(registrations.status, "checked_in"),
      ),
    );
  const totalCheckedIn = checkedInResult[0]?.total ?? 0;

  // Đếm tổng số lượt quét lỗi / gian lận
  const failedScansResult = await db
    .select({ total: count() })
    .from(checkinLogs)
    .where(
      and(
        eq(checkinLogs.eventId, eventId),
        sql`${checkinLogs.scanResult} != 'success'`,
      ),
    );
  const totalFailedScans = failedScansResult[0]?.total ?? 0;

  const attendanceRate =
    event.currentRegistrations > 0
      ? Math.round((totalCheckedIn / event.currentRegistrations) * 1000) / 10
      : 0;

  const occupancyRate =
    event.maxCapacity > 0
      ? Math.round((event.currentRegistrations / event.maxCapacity) * 1000) / 10
      : 0;

  // 3. Time-series: Check-in Velocity (Gom nhóm theo khung 15 phút: 900,000 ms)
  const timeSeriesQuery = await c.env.DB.prepare(`
    SELECT
      (scanned_at / 900000) * 900000 AS time_slot,
      COUNT(*) AS checkin_count
    FROM checkin_logs
    WHERE event_id = ? AND scan_result = 'success'
    GROUP BY time_slot
    ORDER BY time_slot ASC
  `)
    .bind(eventId)
    .all<{ time_slot: number; checkin_count: number }>();

  const timeSeries = (timeSeriesQuery.results || []).map((row) => {
    return {
      timeSlot: row.time_slot,
      formattedTime: new Date(row.time_slot).toLocaleTimeString("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
      count: row.checkin_count,
    };
  });

  // 4. Phân bổ kết quả quét soát vé (Pie Chart - Security & Fraud Analysis)
  const scanResultsQuery = await c.env.DB.prepare(`
    SELECT
      scan_result AS result,
      COUNT(*) AS count
    FROM checkin_logs
    WHERE event_id = ?
    GROUP BY scan_result
  `)
    .bind(eventId)
    .all<{ result: string; count: number }>();

  const scanResults = scanResultsQuery.results || [];

  return c.json({
    event: {
      id: event.id,
      title: event.title,
      slug: event.slug,
      status: event.status,
    },
    summary: {
      totalCapacity: event.maxCapacity,
      totalRegistrations: event.currentRegistrations,
      totalCheckedIn,
      totalFailedScans,
      attendanceRate, // % tham gia thực tế (checked_in / registered)
      occupancyRate, // % lấp đầy hội trường (registered / capacity)
    },
    timeSeries,
    scanResults,
  });
});
