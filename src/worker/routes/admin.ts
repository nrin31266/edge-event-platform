import { Hono } from "hono";
import { eq, desc, count, sql, and } from "drizzle-orm";
import { getDb, events, registrations, checkinLogs, users } from "../db";
import { createAuth } from "../auth";
import { authMiddleware, requireRole } from "../middlewares/auth";
import {
  createEventSchema,
  updateEventSchema,
} from "../../shared/schemas/event";
import { createStaffSchema } from "../../shared/schemas/auth";
import { parsePagination } from "../utils/pagination";
import type { AppEnv } from "../types";

export const adminRoutes = new Hono<AppEnv>();

// Toàn bộ router này yêu cầu phiên đăng nhập với role = 'admin'
adminRoutes.use("*", authMiddleware, requireRole(["admin"]));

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
    return c.json(
      { success: false, error: "page và limit phải là số nguyên dương" },
      400,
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

  // Đếm tổng số sự kiện thỏa mãn điều kiện
  const totalQuery = db.select({ total: count() }).from(events);
  const totalResult = statusFilter
    ? await totalQuery.where(statusFilter)
    : await totalQuery;
  const total = totalResult[0]?.total ?? 0;

  // Lấy danh sách sự kiện
  const listQuery = db.select().from(events);
  const eventList = statusFilter
    ? await listQuery
        .where(statusFilter)
        .orderBy(desc(events.createdAt))
        .limit(limit)
        .offset(offset)
    : await listQuery
        .orderBy(desc(events.createdAt))
        .limit(limit)
        .offset(offset);

  const formattedEvents = eventList.map((e) => ({
    id: e.id,
    title: e.title,
    slug: e.slug,
    description: e.description,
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
// 2. [ADMIN] POST /api/admin/events - Tạo sự kiện mới
// ==========================================
adminRoutes.post("/events", async (c) => {
  const db = getDb(c.env.DB);
  const adminUser = c.get("user");
  const body = await c.req.json().catch(() => null);

  const parseResult = createEventSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json(
      {
        success: false,
        error: "Dữ liệu sự kiện không hợp lệ",
        details: parseResult.error.format(),
      },
      400,
    );
  }

  const data = parseResult.data;
  const now = Date.now();
  const eventId = `evt_${crypto.randomUUID().slice(0, 8)}`;

  try {
    await db.insert(events).values({
      id: eventId,
      title: data.title,
      slug: data.slug,
      description: data.description,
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

    return c.json(
      {
        success: true,
        message: "Tạo sự kiện thành công",
        data: newEvent[0],
      },
      201,
    );
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    if (errorMsg.includes("UNIQUE") || errorMsg.includes("slug")) {
      return c.json(
        {
          success: false,
          error: `Slug '${data.slug}' đã tồn tại, vui lòng chọn slug khác`,
        },
        409,
      );
    }
    return c.json(
      { success: false, error: "Lỗi hệ thống khi tạo sự kiện" },
      500,
    );
  }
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
    return c.json(
      { success: false, error: "Không tìm thấy sự kiện tương ứng" },
      404,
    );
  }

  const event = result[0];
  return c.json({
    success: true,
    data: {
      ...event,
      remainingSpots: Math.max(
        0,
        event.maxCapacity - event.currentRegistrations,
      ),
      isFull: event.currentRegistrations >= event.maxCapacity,
    },
  });
});

// ==========================================
// 4. [ADMIN] PATCH /api/admin/events/:id - Cập nhật thông tin/trạng thái sự kiện
// ==========================================
adminRoutes.patch("/events/:id", async (c) => {
  const db = getDb(c.env.DB);
  const id = c.req.param("id");
  const body = await c.req.json().catch(() => null);

  const parseResult = updateEventSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json(
      {
        success: false,
        error: "Dữ liệu cập nhật không hợp lệ",
        details: parseResult.error.format(),
      },
      400,
    );
  }

  const data = parseResult.data;
  const now = Date.now();

  try {
    const existing = await db
      .select()
      .from(events)
      .where(eq(events.id, id))
      .limit(1);

    if (existing.length === 0) {
      return c.json({ success: false, error: "Sự kiện không tồn tại" }, 404);
    }

    const currentEvent = existing[0];
    const nextStartTime = data.startTime ?? currentEvent.startTime;
    const nextEndTime = data.endTime ?? currentEvent.endTime;

    if (nextEndTime <= nextStartTime) {
      return c.json(
        {
          success: false,
          error: "Thời gian kết thúc phải sau thời gian bắt đầu",
        },
        400,
      );
    }

    if (
      data.maxCapacity !== undefined &&
      data.maxCapacity < currentEvent.currentRegistrations
    ) {
      return c.json(
        {
          success: false,
          error: "Sức chứa mới không thể thấp hơn số lượt đăng ký còn hiệu lực",
        },
        409,
      );
    }

    if (
      (currentEvent.status === "cancelled" ||
        currentEvent.status === "completed") &&
      data.status !== undefined &&
      data.status !== currentEvent.status
    ) {
      return c.json(
        {
          success: false,
          error: "Sự kiện đã kết thúc hoặc đã hủy không thể mở lại để đăng ký",
        },
        409,
      );
    }

    await db
      .update(events)
      .set({
        ...data,
        updatedAt: now,
      })
      .where(eq(events.id, id));

    const updated = await db
      .select()
      .from(events)
      .where(eq(events.id, id))
      .limit(1);

    return c.json({
      success: true,
      message: "Cập nhật sự kiện thành công",
      data: updated[0],
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    if (errorMsg.toUpperCase().includes("CHECK")) {
      return c.json(
        {
          success: false,
          error: "Sức chứa mới không thể thấp hơn số lượt đăng ký còn hiệu lực",
        },
        409,
      );
    }
    console.error(JSON.stringify({ event: "admin_event_update_failed" }));
    return c.json({ success: false, error: "Không thể cập nhật sự kiện" }, 500);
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
    return c.json(
      { success: false, error: "page và limit phải là số nguyên dương" },
      400,
    );
  }
  const { page, limit, offset } = pagination;

  // Đếm tổng số đăng ký
  const totalResult = await db
    .select({ total: count() })
    .from(registrations)
    .where(eq(registrations.eventId, eventId));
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
    .where(eq(registrations.eventId, eventId))
    .orderBy(desc(registrations.createdAt))
    .limit(limit)
    .offset(offset);

  return c.json({
    success: true,
    data: {
      items: list,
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
    return c.json({ success: false, error: "Sự kiện không tồn tại" }, 404);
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
    const date = new Date(row.time_slot);
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return {
      timeSlot: row.time_slot,
      formattedTime: `${hours}:${minutes}`,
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
    success: true,
    data: {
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
    },
  });
});

// ==========================================
// 7. [ADMIN] POST /api/admin/staff - Cấp tài khoản Staff mới
// ==========================================
adminRoutes.post("/staff", async (c) => {
  const db = getDb(c.env.DB);
  const body = await c.req.json().catch(() => null);

  const parseResult = createStaffSchema.safeParse(body);
  if (!parseResult.success) {
    return c.json(
      {
        success: false,
        error: "Thông tin tạo nhân viên không hợp lệ",
        details: parseResult.error.format(),
      },
      400,
    );
  }

  const { name, email, password } = parseResult.data;

  // Kiểm tra email đã tồn tại trong bảng users chưa
  const existingUser = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUser.length > 0) {
    return c.json(
      { success: false, error: "Email này đã được sử dụng trong hệ thống" },
      409,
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
        success: true,
        message: "Cấp tài khoản nhân viên thành công",
        data: {
          id: created.user.id,
          name: created.user.name,
          email: created.user.email,
          role: "staff",
          createdAt: created.user.createdAt,
        },
      },
      201,
    );
  } catch {
    return c.json(
      { success: false, error: "Không thể tạo tài khoản nhân viên" },
      500,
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

  return c.json({
    success: true,
    data: staffList,
  });
});
