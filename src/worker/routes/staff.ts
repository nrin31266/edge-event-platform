import { Hono } from "hono";
import { and, asc, count, eq, exists, sql, isNull } from "drizzle-orm";
import { getDb, events, eventStaff, registrations } from "../db";
import { authMiddleware, requireRole } from "../middlewares/auth";
import { apiError } from "../utils/http";
import { parsePagination } from "../utils/pagination";
import { literalSearch, searchQuerySchema } from "../utils/event-query";
import type { AppEnv } from "../types";

export const staffRoutes = new Hono<AppEnv>();
staffRoutes.use("*", authMiddleware, requireRole(["staff", "admin"]));
const columns = {
  id: events.id,
  title: events.title,
  slug: events.slug,
  imageUrl: events.imageUrl,
  location: events.location,
  startTime: events.startTime,
  endTime: events.endTime,
  status: events.status,
  maxCapacity: events.maxCapacity,
  currentRegistrations: events.currentRegistrations,
  checkedIn: sql<number>`(SELECT COUNT(*) FROM ${registrations} WHERE ${and(eq(registrations.eventId, events.id), eq(registrations.status, "checked_in"))})`,
};
staffRoutes.get("/events", async (c) => {
  const db = getDb(c.env.DB);
  const user = c.get("user");
  const pagination = parsePagination(
    c.req.query("page"),
    c.req.query("limit"),
    { defaultLimit: 10, maxLimit: 50 },
  );
  const query = searchQuerySchema.safeParse(c.req.query("q"));
  if (!pagination || !query.success)
    return apiError(c, 400, "VALIDATION_ERROR", "Bộ lọc không hợp lệ");
  const filter = and(
    isNull(events.deletedAt),
    eq(events.status, "published"),
    literalSearch(query.data, [events.title, events.location]),
    user.role === "admin"
      ? undefined
      : exists(
          db
            .select({ id: eventStaff.eventId })
            .from(eventStaff)
            .where(
              and(
                eq(eventStaff.eventId, events.id),
                eq(eventStaff.staffId, user.id),
              ),
            ),
        ),
  );
  const [{ total }] = await db
    .select({ total: count() })
    .from(events)
    .where(filter);
  const list = await db
    .select(columns)
    .from(events)
    .where(filter)
    .orderBy(asc(events.startTime))
    .limit(pagination.limit)
    .offset(pagination.offset);
  return c.json({
    events: list,
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit) || 1,
    },
  });
});
staffRoutes.get("/events/:id", async (c) => {
  const db = getDb(c.env.DB);
  const user = c.get("user");
  const [event] = await db
    .select(columns)
    .from(events)
    .where(
      and(
        eq(events.id, c.req.param("id")),
        eq(events.status, "published"),
        isNull(events.deletedAt),
      ),
    );
  if (!event) return apiError(c, 404, "NOT_FOUND", "Sự kiện không mở tiếp đón");
  if (user.role !== "admin") {
    const [assignment] = await db
      .select()
      .from(eventStaff)
      .where(
        and(eq(eventStaff.eventId, event.id), eq(eventStaff.staffId, user.id)),
      );
    if (!assignment)
      return apiError(
        c,
        403,
        "FORBIDDEN",
        "Bạn chưa được phân công cho sự kiện này",
      );
  }
  return c.json(event);
});
