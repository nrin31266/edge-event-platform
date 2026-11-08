import { Hono } from "hono";
import { and, count, desc, eq, sql } from "drizzle-orm";
import { getDb, registrations } from "../../db";
import type { AppEnv } from "../../types";
import { apiError } from "../../utils/http";
import { parsePagination } from "../../utils/pagination";
import { literalSearch, searchQuerySchema } from "../../utils/event-query";

export const adminRegistrationsRoutes = new Hono<AppEnv>();

// [ADMIN] GET /api/admin/events/:id/registrations - Danh sách vé người tham gia
adminRegistrationsRoutes.get("/events/:id/registrations", async (c) => {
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
