import { z } from "zod";
import { createAdminRequest } from "./api";
import { eventSchema } from "./events/api";

const count = z.number().int().nonnegative();
const dashboardEvent = eventSchema.pick({
  id: true,
  title: true,
  slug: true,
  status: true,
  location: true,
  startTime: true,
  endTime: true,
  maxCapacity: true,
  currentRegistrations: true,
});
const dashboardSchema = z.object({
  summary: z.object({
    totalEvents: count,
    totalRegistrations: count,
    totalCheckedIn: count,
    totalStaff: count,
  }),
  statusCounts: z.object({
    draft: count,
    published: count,
    cancelled: count,
    completed: count,
  }),
  dailyActivity: z
    .array(
      z.object({
        day: z.number().int(),
        registrations: count,
        checkins: count,
      }),
    )
    .length(14),
  upcoming: z.array(dashboardEvent),
  drafts: z.array(dashboardEvent),
  generatedAt: z.number(),
});
export type DashboardData = z.infer<typeof dashboardSchema>;
export const fetchDashboard = (signal: AbortSignal) =>
  createAdminRequest((...args) => globalThis.fetch(...args))(
    "/api/admin/dashboard",
    dashboardSchema,
    { signal },
  );
