import { Hono } from "hono";
import { and, asc, desc, eq, gt, isNull } from "drizzle-orm";
import { getDb, events } from "../../db";
import type { AppEnv } from "../../types";

export const dashboardRoutes = new Hono<AppEnv>();
dashboardRoutes.get("/dashboard", async (c) => {
  const generatedAt = Date.now();
  const dayMs = 86_400_000;
  const today =
    Math.floor((generatedAt + 25_200_000) / dayMs) * dayMs - 25_200_000;
  const activityStart = today - 13 * dayMs;
  const [counts, statuses, signups, checkins] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT
      (SELECT COUNT(*) FROM events WHERE deleted_at IS NULL) AS totalEvents,
      (SELECT COUNT(*) FROM registrations WHERE status != 'cancelled' AND event_id IN (SELECT id FROM events WHERE deleted_at IS NULL)) AS totalRegistrations,
      (SELECT COUNT(*) FROM registrations WHERE status = 'checked_in' AND event_id IN (SELECT id FROM events WHERE deleted_at IS NULL)) AS totalCheckedIn,
      (SELECT COUNT(*) FROM users WHERE role = 'staff') AS totalStaff`),
    c.env.DB.prepare(
      "SELECT status, COUNT(*) AS count FROM events WHERE deleted_at IS NULL GROUP BY status",
    ),
    c.env.DB.prepare(`SELECT CAST((created_at + 25200000) / 86400000 AS INTEGER) * 86400000 - 25200000 AS day, COUNT(*) AS total
      FROM registrations WHERE event_id IN (SELECT id FROM events WHERE deleted_at IS NULL) AND created_at >= ? AND created_at <= ? GROUP BY day`).bind(
      activityStart,
      generatedAt,
    ),
    c.env.DB.prepare(`SELECT CAST((checked_in_at + 25200000) / 86400000 AS INTEGER) * 86400000 - 25200000 AS day, COUNT(*) AS total
      FROM registrations WHERE status = 'checked_in' AND event_id IN (SELECT id FROM events WHERE deleted_at IS NULL) AND checked_in_at >= ? AND checked_in_at <= ? GROUP BY day`).bind(
      activityStart,
      generatedAt,
    ),
  ]);
  const registrationsByDay = new Map(
    (signups.results as { day: number; total: number }[]).map((row) => [
      row.day,
      row.total,
    ]),
  );
  const checkinsByDay = new Map(
    (checkins.results as { day: number; total: number }[]).map((row) => [
      row.day,
      row.total,
    ]),
  );
  const dailyActivity = Array.from({ length: 14 }, (_, index) => {
    const day = activityStart + index * dayMs;
    return {
      day,
      registrations: registrationsByDay.get(day) ?? 0,
      checkins: checkinsByDay.get(day) ?? 0,
    };
  });
  const statusCounts: Record<string, number> = {
    draft: 0,
    published: 0,
    completed: 0,
    cancelled: 0,
  };
  for (const row of statuses.results as { status: string; count: number }[])
    statusCounts[row.status] = row.count;
  const db = getDb(c.env.DB);
  const columns = {
    id: events.id,
    title: events.title,
    slug: events.slug,
    status: events.status,
    location: events.location,
    startTime: events.startTime,
    endTime: events.endTime,
    maxCapacity: events.maxCapacity,
    currentRegistrations: events.currentRegistrations,
  };
  const upcoming = await db
    .select(columns)
    .from(events)
    .where(
      and(
        eq(events.status, "published"),
        gt(events.endTime, generatedAt),
        isNull(events.deletedAt),
      ),
    )
    .orderBy(asc(events.startTime))
    .limit(5);
  const drafts = await db
    .select(columns)
    .from(events)
    .where(and(eq(events.status, "draft"), isNull(events.deletedAt)))
    .orderBy(desc(events.updatedAt))
    .limit(5);
  return c.json({
    summary: counts.results[0],
    statusCounts,
    dailyActivity,
    upcoming,
    drafts,
    generatedAt,
  });
});
