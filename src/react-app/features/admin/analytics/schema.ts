import { z } from "zod";
import type { EventAnalyticsData } from "../../../../shared/types/api";

const count = z.number().int().nonnegative();
const rate = z.number().nonnegative();
// Validate dates before Intl/Recharts consume them. All API fields are required;
// a malformed response must not silently become a report containing zeroes.
export const analyticsSchema = z.object({
  event: z.object({
    id: z.string().min(1),
    title: z.string(),
    slug: z.string(),
    status: z.enum(["draft", "published", "completed", "cancelled"]),
  }),
  summary: z.object({
    totalCapacity: count,
    totalRegistrations: count,
    totalCheckedIn: count,
    totalFailedScans: count,
    attendanceRate: rate,
    occupancyRate: rate,
  }),
  timeSeries: z.array(
    z.object({
      timeSlot: z
        .number()
        .int()
        .refine((value) => Number.isFinite(new Date(value).getTime())),
      formattedTime: z.string(),
      count,
    }),
  ),
  scanResults: z.array(z.object({ result: z.string().min(1), count })),
}) satisfies z.ZodType<EventAnalyticsData>;

export type Analytics = z.infer<typeof analyticsSchema>;
