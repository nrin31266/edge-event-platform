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
    .select({ id: events.id })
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
    .select({ id: events.id })
    .from(events)
    .where(eq(events.id, eventId));
  if (!event) return apiError(c, 404, "NOT_FOUND", "Sự kiện không tồn tại");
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
  const rows = await db
    .insert(eventStaff)
    .values({
      eventId,
      staffId,
      assignedBy: c.get("user").id,
      assignedAt: Date.now(),
    })
    .onConflictDoNothing()
    .returning();
  return c.json({ eventId, staffId }, rows.length ? 201 : 200);
});

assignmentRoutes.delete("/events/:id/staff/:staffId", async (c) => {
  const db = getDb(c.env.DB);
  await db
    .delete(eventStaff)
    .where(
      and(
        eq(eventStaff.eventId, c.req.param("id")),
        eq(eventStaff.staffId, c.req.param("staffId")),
      ),
    );
  return c.body(null, 204);
});
