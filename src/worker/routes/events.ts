import { apiError } from "../utils/http";
import { Hono } from "hono";
import { and, count, desc, eq, asc, gt, lte, isNull } from "drizzle-orm";
import { z } from "zod";
import { literalSearch, searchQuerySchema } from "../utils/event-query";
import { getDb, events } from "../db";
import { parsePagination } from "../utils/pagination";

export const eventRoutes = new Hono<{ Bindings: Env }>();

function toPublicEvent(event: typeof events.$inferSelect) {
  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    description: event.description,
    imageUrl: event.imageUrl,
    location: event.location,
    startTime: event.startTime,
    endTime: event.endTime,
    maxCapacity: event.maxCapacity,
    currentRegistrations: event.currentRegistrations,
    remainingSpots: Math.max(0, event.maxCapacity - event.currentRegistrations),
    isFull: event.currentRegistrations >= event.maxCapacity,
    createdAt: event.createdAt,
  };
}

// ==========================================
// [PUBLIC] GET /api/events - Danh sách sự kiện đã công bố (Published only)
// ==========================================
eventRoutes.get("/", async (c) => {
  const db = getDb(c.env.DB);
  const pagination = parsePagination(
    c.req.query("page"),
    c.req.query("limit"),
    {
      defaultLimit: 10,
      maxLimit: 50,
    },
  );
  if (!pagination) {
    return apiError(
      c,
      400,
      "VALIDATION_ERROR",
      "page và limit phải là số nguyên dương",
    );
  }
  const { page, limit, offset } = pagination;
  const query = searchQuerySchema.safeParse(c.req.query("q"));
  const time = z
    .enum(["all", "upcoming", "ongoing", "past"])
    .default("all")
    .safeParse(c.req.query("time"));
  if (!query.success || !time.success)
    return apiError(c, 400, "VALIDATION_ERROR", "Bộ lọc không hợp lệ");
  const now = Date.now();
  const filter = and(
    isNull(events.deletedAt),
    eq(events.status, "published"),
    literalSearch(query.data, [events.title, events.location]),
    time.data === "upcoming"
      ? gt(events.startTime, now)
      : time.data === "ongoing"
        ? and(lte(events.startTime, now), gt(events.endTime, now))
        : time.data === "past"
          ? lte(events.endTime, now)
          : undefined,
  );

  // Đếm tổng số sự kiện published
  const totalResult = await db
    .select({ total: count() })
    .from(events)
    .where(filter);
  const total = totalResult[0]?.total ?? 0;

  // Lấy danh sách sự kiện published sắp xếp theo thời gian bắt đầu
  const eventList = await db
    .select()
    .from(events)
    .where(filter)
    .orderBy(
      time.data === "upcoming" || time.data === "ongoing"
        ? asc(events.startTime)
        : desc(events.startTime),
    )
    .limit(limit)
    .offset(offset);

  const formattedEvents = eventList.map(toPublicEvent);

  return c.json({
    events: formattedEvents,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

// ==========================================
// [PUBLIC] GET /api/events/:slug - Chi tiết sự kiện theo slug
// ==========================================
eventRoutes.get("/:slug", async (c) => {
  const db = getDb(c.env.DB);
  const slug = c.req.param("slug");

  const result = await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.slug, slug),
        eq(events.status, "published"),
        isNull(events.deletedAt),
      ),
    )
    .limit(1);

  if (result.length === 0) {
    return apiError(c, 404, "NOT_FOUND", "Không tìm thấy sự kiện tương ứng");
  }

  const event = result[0];
  return c.json(toPublicEvent(event));
});
