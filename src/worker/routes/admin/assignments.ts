import { Hono } from "hono";
import { and, eq, asc } from "drizzle-orm";
import { assignStaffSchema } from "../../../shared/schemas/event";
import { getDb, eventStaff, events, users } from "../../db";
import { apiError, parseJson } from "../../utils/http";
import type { AppEnv } from "../../types";

// Mounted below the Admin authentication/role middleware.
export const assignmentRoutes = new Hono<AppEnv>();

assignmentRoutes.get("/events/:id/staff", async (c) => {
  const db = getDb(c.env.DB);
  const id = c.req.param("id");
  const [event] = await db
    .select({ id: events.id, deletedAt: events.deletedAt })
    .from(events)
    .where(eq(events.id, id));
  if (!event) return apiError(c, 404, "NOT_FOUND", "Sự kiện không tồn tại");
  const roster = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      assignedAt: eventStaff.assignedAt,
    })
    .from(eventStaff)
    .innerJoin(users, eq(users.id, eventStaff.staffId))
    .where(eq(eventStaff.eventId, id))
    .orderBy(asc(users.name));
  return c.json(roster);
});

assignmentRoutes.post("/events/:id/staff", async (c) => {
  const { staffId } = await parseJson(c, assignStaffSchema);
  const eventId = c.req.param("id");
  const db = getDb(c.env.DB);
  const [event] = await db
    .select({ id: events.id, deletedAt: events.deletedAt })
    .from(events)
    .where(eq(events.id, eventId));
  if (!event) return apiError(c, 404, "NOT_FOUND", "Sự kiện không tồn tại");
  if (event.deletedAt !== null)
    return apiError(c, 409, "CONFLICT", "Sự kiện đã xoá, không thể phân công");
  const [staff] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, staffId), eq(users.role, "staff")));
  if (!staff)
    return apiError(
      c,
      400,
      "VALIDATION_ERROR",
      "Hãy chọn tài khoản Staff hợp lệ",
    );
  const rows =
    await c.env.DB.prepare(`INSERT INTO event_staff (event_id,staff_id,assigned_by,assigned_at)
    SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM events WHERE id=? AND deleted_at IS NULL)
    ON CONFLICT (event_id,staff_id) DO NOTHING RETURNING event_id`)
      .bind(eventId, staffId, c.get("user").id, Date.now(), eventId)
      .all();
  if (!rows.results.length) {
    const current = await c.env.DB.prepare(
      "SELECT deleted_at FROM events WHERE id=?",
    )
      .bind(eventId)
      .first();
    if (!current || current.deleted_at !== null)
      return apiError(
        c,
        409,
        "CONFLICT",
        "Sự kiện đã xoá, không thể phân công",
      );
  }
  return c.json({ eventId, staffId }, rows.results.length ? 201 : 200);
});

assignmentRoutes.delete("/events/:id/staff/:staffId", async (c) => {
  const eventId = c.req.param("id");
  const [removed, events] = await c.env.DB.batch<{ deleted_at: number | null }>(
    [
      c.env.DB.prepare(`DELETE FROM event_staff WHERE event_id=? AND staff_id=?
      AND EXISTS (SELECT 1 FROM events WHERE id=? AND deleted_at IS NULL)`).bind(
        eventId,
        c.req.param("staffId"),
        eventId,
      ),
      c.env.DB.prepare("SELECT deleted_at FROM events WHERE id=?").bind(
        eventId,
      ),
    ],
  );
  if (removed.meta.changes > 0) return c.body(null, 204);
  const current = events.results[0];
  if (!current) return apiError(c, 404, "NOT_FOUND", "Sự kiện không tồn tại");
  if (current.deleted_at !== null)
    return apiError(
      c,
      409,
      "CONFLICT",
      "Sự kiện đã xoá, không thể đổi phân công",
    );
  return c.body(null, 204);
});
