import { z } from "zod";
import { analyticsSchema } from "../analytics/schema";
import { createAdminRequest } from "../api";
import { imageUrlSchema } from "../../../../shared/schemas/event";
export { AdminApiError as AdminEventApiError } from "../api";
import type {
  CreateEventInput,
  UpdateEventInput,
} from "../../../../shared/schemas/event";

export const eventStatusSchema = z.enum([
  "draft",
  "published",
  "completed",
  "cancelled",
]);
export type EventStatus = z.infer<typeof eventStatusSchema>;
export type EventFilter = EventStatus | "all" | "deleted";
export const statusLabels: Record<EventStatus, string> = {
  draft: "Bản nháp",
  published: "Đã công bố",
  completed: "Đã hoàn tất",
  cancelled: "Đã hủy",
};
const timestamp = z
  .number()
  .int()
  .refine((n) => Number.isFinite(new Date(n).getTime()));
// The common fields returned by Admin event read/write endpoints. POST/PATCH do not
// include the extra derived capacity fields present on GET responses.
export const eventSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  imageUrl: imageUrlSchema.nullable().optional(),
  deletedAt: timestamp.nullable().optional(),
  location: z.string(),
  startTime: timestamp,
  endTime: timestamp,
  maxCapacity: z.number().int().positive(),
  currentRegistrations: z.number().int().nonnegative(),
  status: eventStatusSchema,
  createdBy: z.string().nullable(),
  createdAt: timestamp,
  updatedAt: timestamp,
});
export const paginationSchema = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().positive(),
});
const listSchema = z.object({
  events: z.array(eventSchema),
  pagination: paginationSchema,
});
const registrationListSchema = z.object({
  registrations: z.array(
    z.object({
      id: z.string(),
      attendeeName: z.string(),
      attendeeEmail: z.string(),
      attendeePhone: z.string().nullable(),
      ticketCode: z.string(),
      status: z.enum(["confirmed", "checked_in", "cancelled"]),
      checkedInAt: timestamp.nullable(),
      createdAt: timestamp,
    }),
  ),
  pagination: paginationSchema,
});
export type AdminEvent = z.infer<typeof eventSchema>;
export type AdminEventList = z.infer<typeof listSchema>;
export type RegistrationList = z.infer<typeof registrationListSchema>;
export type PageInfo = z.infer<typeof paginationSchema>;

export function createAdminEventsApi(
  transport: typeof fetch = globalThis.fetch,
) {
  const request = createAdminRequest(transport);
  const path = (id: string) => `/api/admin/events/${encodeURIComponent(id)}`;
  return {
    list: (
      page: number,
      status: EventFilter,
      signal?: AbortSignal,
      limit = 10,
      query = "",
    ) =>
      request(
        `/api/admin/events?page=${page}&limit=${limit}&status=${status}${query ? `&q=${encodeURIComponent(query)}` : ""}`,
        listSchema,
        { signal },
      ),
    get: (id: string, signal?: AbortSignal) =>
      request(path(id), eventSchema, { signal }),
    analytics: (id: string, signal?: AbortSignal) =>
      request(`${path(id)}/analytics`, analyticsSchema, { signal }),
    create: (data: CreateEventInput) =>
      request("/api/admin/events", eventSchema, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: UpdateEventInput) =>
      request(path(id), eventSchema, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    remove: (id: string) =>
      request(path(id), eventSchema, { method: "DELETE" }),
    registrations: (
      id: string,
      page: number,
      signal?: AbortSignal,
      query = "",
      status = "all",
    ) =>
      request(
        `${path(id)}/registrations?page=${page}&limit=20${query ? `&q=${encodeURIComponent(query)}` : ""}${status !== "all" ? `&status=${encodeURIComponent(status)}` : ""}`,
        registrationListSchema,
        { signal },
      ),
  };
}
export type AdminEventsApi = ReturnType<typeof createAdminEventsApi>;
export const adminEventsApi = createAdminEventsApi();
