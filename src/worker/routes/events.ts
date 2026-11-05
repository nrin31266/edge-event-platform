import { Hono } from "hono";
import { and, count, desc, eq } from "drizzle-orm";
import { getDb, events } from "../db";
import { parsePagination } from "../utils/pagination";

export const eventRoutes = new Hono<{ Bindings: Env }>();

function toPublicEvent(event: typeof events.$inferSelect) {
  return {
    id: event.id,
    title: event.title,
    slug: event.slug,
    description: event.description,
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
    return c.json(
      { success: false, error: "page và limit phải là số nguyên dương" },
      400,
    );
  }
  const { page, limit, offset } = pagination;

  // Đếm tổng số sự kiện published
  const totalResult = await db
    .select({ total: count() })
    .from(events)
    .where(eq(events.status, "published"));
  const total = totalResult[0]?.total ?? 0;

  // Lấy danh sách sự kiện published sắp xếp theo thời gian bắt đầu
  const eventList = await db
    .select()
    .from(events)
    .where(eq(events.status, "published"))
    .orderBy(desc(events.startTime))
    .limit(limit)
    .offset(offset);

  const formattedEvents = eventList.map(toPublicEvent);

  return c.json({
    success: true,
    data: {
      events: formattedEvents,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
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
    .where(and(eq(events.slug, slug), eq(events.status, "published")))
    .limit(1);

  if (result.length === 0) {
    return c.json(
      { success: false, error: "Không tìm thấy sự kiện tương ứng" },
      404,
    );
  }

  const event = result[0];
  return c.json({
    success: true,
    data: toPublicEvent(event),
  });
});
