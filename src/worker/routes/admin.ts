import { apiError, parseJson } from "../utils/http";
import { Hono } from "hono";
import { eq, desc, count, sql, and } from "drizzle-orm";
import { getDb, events, registrations, checkinLogs, users } from "../db";
import { createAuth } from "../auth";
import { isAPIError } from "better-auth/api";
import { databaseErrorMessage } from "../utils/database-error";
import { authMiddleware, requireRole } from "../middlewares/auth";
import {
  createEventSchema,
  updateEventSchema,
} from "../../shared/schemas/event";
import { createStaffSchema } from "../../shared/schemas/auth";
import { parsePagination } from "../utils/pagination";
import type { AppEnv } from "../types";
import {
  generateEventSlug,
  literalSearch,
  searchQuerySchema,
} from "../utils/event-query";
import { assignmentRoutes } from "./assignments";
import { dashboardRoutes } from "./dashboard";

export const adminRoutes = new Hono<AppEnv>();

// Toàn bộ router này yêu cầu phiên đăng nhập với role = 'admin'
adminRoutes.use("*", authMiddleware, requireRole(["admin"]));
adminRoutes.route("/", assignmentRoutes);
adminRoutes.route("/", dashboardRoutes);

// ==========================================
// 1. [ADMIN] GET /api/admin/events - Danh sách tất cả sự kiện (hỗ trợ lọc status & phân trang)
// ==========================================
adminRoutes.get("/events", async (c) => {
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
    (!isSpecificStatus(statusParam) && statusParam !== "all") ||
    !query.success
  ) {
    return apiError(c, 400, "VALIDATION_ERROR", "Bộ lọc không hợp lệ");
  }
  const filter = and(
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

// ==========================================
// 2. [ADMIN] POST /api/admin/events - Tạo sự kiện mới
// ==========================================
adminRoutes.post("/events", async (c) => {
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
        status: "draft",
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

// ==========================================
// 3. [ADMIN] GET /api/admin/events/:id - Xem chi tiết sự kiện
// ==========================================
adminRoutes.get("/events/:id", async (c) => {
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

// ==========================================
// 4. [ADMIN] PATCH /api/admin/events/:id - Cập nhật thông tin/trạng thái sự kiện
// ==========================================
adminRoutes.patch("/events/:id", async (c) => {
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
      .where(and(eq(events.id, id), eq(events.status, currentEvent.status)))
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

// ==========================================
// 5. [ADMIN] GET /api/admin/events/:id/registrations - Danh sách vé người tham gia
// ==========================================
adminRoutes.get("/events/:id/registrations", async (c) => {
  const db = getDb(c.env.DB);
  const eventId = c.req.param("id");
  const pagination = parsePagination(
    c.req.query("page"),
    c.req.query("limit"),
    {
      defaultLimit: 20,
      maxLimit: 100,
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
  const status = c.req.query("status") ?? "all";
  if (
    !query.success ||
    !["all", "confirmed", "checked_in", "cancelled"].includes(status)
  ) {
    return apiError(c, 400, "VALIDATION_ERROR", "Bộ lọc không hợp lệ");
  }
  const filter = and(
    eq(registrations.eventId, eventId),
    status === "all" ? undefined : sql`${registrations.status} = ${status}`,
    literalSearch(query.data, [
      registrations.attendeeName,
      registrations.attendeeEmail,
      registrations.ticketCode,
    ]),
  );

  // Đếm tổng số đăng ký
  const totalResult = await db
    .select({ total: count() })
    .from(registrations)
    .where(filter);
  const total = totalResult[0]?.total ?? 0;

  const list = await db
    .select({
      id: registrations.id,
      attendeeName: registrations.attendeeName,
      attendeeEmail: registrations.attendeeEmail,
      attendeePhone: registrations.attendeePhone,
      ticketCode: registrations.ticketCode,
      status: registrations.status,
      checkedInAt: registrations.checkedInAt,
      createdAt: registrations.createdAt,
    })
    .from(registrations)
    .where(filter)
    .orderBy(desc(registrations.createdAt))
    .limit(limit)
    .offset(offset);

  return c.json({
    registrations: list,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  });
});

// ==========================================
// 6. [ADMIN] GET /api/admin/events/:id/analytics - Dữ liệu Analytics cho Member 4
// ==========================================
adminRoutes.get("/events/:id/analytics", async (c) => {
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

// ==========================================
// 7. [ADMIN] POST /api/admin/staff - Cấp tài khoản Staff mới
// ==========================================
adminRoutes.post("/staff", async (c) => {
  const db = getDb(c.env.DB);
  const { name, email, password } = await parseJson(c, createStaffSchema);

  // Kiểm tra email đã tồn tại trong bảng users chưa
  const existingUser = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUser.length > 0) {
    return apiError(
      c,
      409,
      "CONFLICT",
      "Email này đã được sử dụng trong hệ thống",
    );
  }

  try {
    const auth = createAuth(c.env);
    const created = await auth.api.createUser({
      body: { name, email, password },
      headers: c.req.raw.headers,
    });

    return c.json(
      {
        id: created.user.id,
        name: created.user.name,
        email: created.user.email,
        role: "staff",
        createdAt: created.user.createdAt,
      },
      201,
    );
  } catch (error) {
    if (
      isAPIError(error) &&
      error.body?.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
    ) {
      return apiError(
        c,
        409,
        "CONFLICT",
        "Email này đã được sử dụng trong hệ thống",
      );
    }
    console.error(JSON.stringify({ event: "staff_create_failed" }));
    return apiError(
      c,
      500,
      "INTERNAL_ERROR",
      "Không thể tạo tài khoản nhân viên",
    );
  }
});

// ==========================================
// 8. [ADMIN] GET /api/admin/staff - Xem danh sách nhân viên Staff
// ==========================================
adminRoutes.get("/staff", async (c) => {
  const db = getDb(c.env.DB);

  const staffList = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.role, "staff"))
    .orderBy(desc(users.createdAt));

  return c.json(staffList);
});
