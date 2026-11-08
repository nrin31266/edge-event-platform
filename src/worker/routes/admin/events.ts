import { Hono } from "hono";
import { and, count, desc, eq, isNull, isNotNull } from "drizzle-orm";
import { getDb, events } from "../../db";
import {
  createEventSchema,
  updateEventSchema,
} from "../../../shared/schemas/event";
import type { AppEnv } from "../../types";
import { apiError, parseJson } from "../../utils/http";
import { databaseErrorMessage } from "../../utils/database-error";
import { parsePagination } from "../../utils/pagination";
import {
  generateEventSlug,
  literalSearch,
  searchQuerySchema,
} from "../../utils/event-query";

export const adminEventsRoutes = new Hono<AppEnv>();

// [ADMIN] GET /api/admin/events - Danh sách tất cả sự kiện (hỗ trợ lọc status & phân trang)
adminEventsRoutes.get("/events", async (c) => {
  const db = getDb(c.env.DB);
  const statusParam = c.req.query("status") || "all";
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

  const validStatuses = [
    "draft",
    "published",
    "completed",
    "cancelled",
  ] as const;
  type EventStatus = (typeof validStatuses)[number];

  const isSpecificStatus = (val: string): val is EventStatus =>
    validStatuses.includes(val as EventStatus);

  const statusFilter = isSpecificStatus(statusParam)
    ? eq(events.status, statusParam)
    : undefined;
  const query = searchQuerySchema.safeParse(c.req.query("q"));
  if (
    (!isSpecificStatus(statusParam) &&
      statusParam !== "all" &&
      statusParam !== "deleted") ||
    !query.success
  ) {
    return apiError(c, 400, "VALIDATION_ERROR", "Bộ lọc không hợp lệ");
  }
  const filter = and(
    statusParam === "deleted"
      ? isNotNull(events.deletedAt)
      : isNull(events.deletedAt),
    statusFilter,
    literalSearch(query.data, [events.title, events.location]),
  );

  // Đếm tổng số sự kiện thỏa mãn điều kiện
  const totalQuery = db.select({ total: count() }).from(events);
  const totalResult = await totalQuery.where(filter);
  const total = totalResult[0]?.total ?? 0;

  // Lấy danh sách sự kiện
  const listQuery = db.select().from(events);
  const eventList = await listQuery
    .where(filter)
    .orderBy(desc(events.createdAt))
    .limit(limit)
    .offset(offset);

  const formattedEvents = eventList.map((e) => ({
    id: e.id,
    title: e.title,
    slug: e.slug,
    description: e.description,
    imageUrl: e.imageUrl,
    deletedAt: e.deletedAt,
    location: e.location,
    startTime: e.startTime,
    endTime: e.endTime,
    maxCapacity: e.maxCapacity,
    currentRegistrations: e.currentRegistrations,
    remainingSpots: Math.max(0, e.maxCapacity - e.currentRegistrations),
    isFull: e.currentRegistrations >= e.maxCapacity,
    status: e.status,
    createdBy: e.createdBy,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  }));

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

// [ADMIN] POST /api/admin/events - Tạo sự kiện mới
adminEventsRoutes.post("/events", async (c) => {
  const db = getDb(c.env.DB);
  const adminUser = c.get("user");
  const data = await parseJson(c, createEventSchema);
  const now = Date.now();
  const eventId = `evt_${crypto.randomUUID().slice(0, 8)}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = data.slug ?? generateEventSlug(data.title);
    try {
      await db.insert(events).values({
        id: eventId,
        title: data.title,
        slug,
        description: data.description,
        imageUrl: data.imageUrl,
        location: data.location,
        startTime: data.startTime,
        endTime: data.endTime,
        maxCapacity: data.maxCapacity,
        currentRegistrations: 0,
        status: data.status ?? "draft",
        createdBy: adminUser.id,
        createdAt: now,
        updatedAt: now,
      });

      const newEvent = await db
        .select()
        .from(events)
        .where(eq(events.id, eventId))
        .limit(1);

      return c.json(newEvent[0], 201);
    } catch (err: unknown) {
      const errorMsg = databaseErrorMessage(err);
      if (errorMsg.includes("UNIQUE constraint failed: events.slug")) {
        if (!data.slug && attempt < 2) continue;
        return apiError(
          c,
          409,
          "CONFLICT",
          "Đường dẫn sự kiện đã tồn tại, vui lòng thử lại",
        );
      }
      console.error(JSON.stringify({ event: "admin_event_create_failed" }));
      return apiError(c, 500, "INTERNAL_ERROR", "Lỗi hệ thống khi tạo sự kiện");
    }
  }
  return apiError(c, 500, "INTERNAL_ERROR", "Không thể tạo sự kiện");
});

// [ADMIN] GET /api/admin/events/:id - Xem chi tiết sự kiện
adminEventsRoutes.get("/events/:id", async (c) => {
  const db = getDb(c.env.DB);
  const id = c.req.param("id");

  const result = await db
    .select()
    .from(events)
    .where(eq(events.id, id))
    .limit(1);

  if (result.length === 0) {
    return apiError(c, 404, "NOT_FOUND", "Không tìm thấy sự kiện tương ứng");
  }

  const event = result[0];
  return c.json({
    ...event,
    remainingSpots: Math.max(0, event.maxCapacity - event.currentRegistrations),
    isFull: event.currentRegistrations >= event.maxCapacity,
  });
});

// [ADMIN] PATCH /api/admin/events/:id - Cập nhật thông tin/trạng thái sự kiện
adminEventsRoutes.patch("/events/:id", async (c) => {
  const db = getDb(c.env.DB);
  const id = c.req.param("id");
  const data = await parseJson(c, updateEventSchema);
  const now = Date.now();

  try {
    const existing = await db
      .select()
      .from(events)
      .where(eq(events.id, id))
      .limit(1);

    if (existing.length === 0) {
      return apiError(c, 404, "NOT_FOUND", "Sự kiện không tồn tại");
    }

    const currentEvent = existing[0];
    if (currentEvent.deletedAt !== null)
      return apiError(
        c,
        409,
        "CONFLICT",
        "Sự kiện đã xoá, không thể chỉnh sửa",
      );
    const nextStartTime = data.startTime ?? currentEvent.startTime;
    const nextEndTime = data.endTime ?? currentEvent.endTime;

    if (nextEndTime <= nextStartTime) {
      return apiError(
        c,
        400,
        "VALIDATION_ERROR",
        "Thời gian kết thúc phải sau thời gian bắt đầu",
      );
    }

    if (
      data.maxCapacity !== undefined &&
      data.maxCapacity < currentEvent.currentRegistrations
    ) {
      return apiError(
        c,
        409,
        "CONFLICT",
        "Sức chứa mới không thể thấp hơn số lượt đăng ký còn hiệu lực",
      );
    }

    if (
      (currentEvent.status === "cancelled" ||
        currentEvent.status === "completed") &&
      data.status !== undefined &&
      data.status !== currentEvent.status
    ) {
      return apiError(
        c,
        409,
        "CONFLICT",
        "Sự kiện đã kết thúc hoặc đã hủy không thể mở lại để đăng ký",
      );
    }

    const [updated] = await db
      .update(events)
      .set({
        ...data,
        updatedAt: now,
      })
      .where(
        and(
          eq(events.id, id),
          eq(events.status, currentEvent.status),
          isNull(events.deletedAt),
        ),
      )
      .returning();

    if (!updated) {
      return apiError(
        c,
        409,
        "CONFLICT",
        "Trạng thái sự kiện đã thay đổi, vui lòng tải lại và thử lại",
      );
    }

    return c.json(updated);
  } catch (err: unknown) {
    const errorMsg = databaseErrorMessage(err);
    if (errorMsg.includes("UNIQUE constraint failed: events.slug")) {
      return apiError(c, 409, "CONFLICT", "Slug đã được sử dụng");
    }
    if (errorMsg.includes("check_event_times")) {
      return apiError(
        c,
        400,
        "VALIDATION_ERROR",
        "Thời gian kết thúc phải sau thời gian bắt đầu",
      );
    }
    if (errorMsg.includes("check_capacity_limit")) {
      return apiError(
        c,
        409,
        "CONFLICT",
        "Sức chứa mới không thể thấp hơn số lượt đăng ký còn hiệu lực",
      );
    }
    console.error(JSON.stringify({ event: "admin_event_update_failed" }));
    return apiError(c, 500, "INTERNAL_ERROR", "Không thể cập nhật sự kiện");
  }
});

// Keep registrations, assignments and audit logs; repeated deletion is idempotent.
adminEventsRoutes.delete("/events/:id", async (c) => {
  const db = getDb(c.env.DB);
  const id = c.req.param("id");
  const now = Date.now();
  const [deleted] = await db
    .update(events)
    .set({ deletedAt: now, updatedAt: now })
    .where(and(eq(events.id, id), isNull(events.deletedAt)))
    .returning();
  if (deleted) return c.json(deleted);
  const [existing] = await db
    .select()
    .from(events)
    .where(eq(events.id, id))
    .limit(1);
  return existing
    ? c.json(existing)
    : apiError(c, 404, "NOT_FOUND", "Sự kiện không tồn tại");
});
