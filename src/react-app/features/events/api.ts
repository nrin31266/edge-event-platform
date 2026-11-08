import { z } from "zod";
import { imageUrlSchema } from "../../../shared/schemas/event";

// Local DTOs mirror GET /api/events and GET /api/events/:slug.
// Event timestamps are Unix milliseconds; description is nullable.
const timestamp = z
  .number()
  .int()
  .refine((value) => !Number.isNaN(new Date(value).getTime()));
const publicEventSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullable(),
  imageUrl: imageUrlSchema.nullable().optional(),
  location: z.string(),
  startTime: timestamp,
  endTime: timestamp,
  maxCapacity: z.number().int().positive(),
  currentRegistrations: z.number().int().nonnegative(),
  remainingSpots: z.number().int().nonnegative(),
  isFull: z.boolean(),
  createdAt: timestamp,
});
const eventListSchema = z.object({
  events: z.array(publicEventSchema),
  pagination: z.object({
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().positive(),
  }),
});
export type PublicEvent = z.infer<typeof publicEventSchema>;
export type EventList = z.infer<typeof eventListSchema>;

export class EventApiError extends Error {
  constructor(public readonly status: number) {
    super("Không thể tải thông tin sự kiện.");
  }
}

async function request(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(path, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new EventApiError(response.status);
  return response.json();
}

export async function fetchEvents(
  page: number,
  signal: AbortSignal,
  query = "",
  time = "all",
): Promise<EventList> {
  return eventListSchema.parse(
    await request(
      `/api/events?page=${page}&limit=10${query ? `&q=${encodeURIComponent(query)}` : ""}${time !== "all" ? `&time=${encodeURIComponent(time)}` : ""}`,
      signal,
    ),
  );
}

export async function fetchEvent(
  slug: string,
  signal: AbortSignal,
): Promise<PublicEvent> {
  return publicEventSchema.parse(
    await request(`/api/events/${encodeURIComponent(slug)}`, signal),
  );
}
