import { z } from "zod";
import { analyticsSchema } from "../analytics/schema";
import { API_ERROR_CODES } from "../../../../shared/types/api";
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
// The common fields returned by all five Admin endpoints. POST/PATCH do not
// include the extra derived capacity fields present on GET responses.
const eventSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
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
const paginationSchema = z.object({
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
const errorSchema = z.object({
  error: z.object({
    code: z.enum(API_ERROR_CODES),
    message: z.string(),
    details: z
      .array(z.object({ path: z.string(), message: z.string() }))
      .optional(),
  }),
});
export type AdminEvent = z.infer<typeof eventSchema>;
export type AdminEventList = z.infer<typeof listSchema>;
export type RegistrationList = z.infer<typeof registrationListSchema>;
export type PageInfo = z.infer<typeof paginationSchema>;

export class AdminEventApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code = "INTERNAL_ERROR",
    message = "Chưa thể hoàn tất yêu cầu. Vui lòng thử lại.",
    public readonly details: { path: string; message: string }[] = [],
  ) {
    super(message);
  }
}

export function createAdminEventsApi(
  transport: typeof fetch = globalThis.fetch,
) {
  async function request<T>(
    path: string,
    schema: z.ZodType<T>,
    init: RequestInit = {},
  ): Promise<T> {
    let response: Response;
    try {
      const options = {
        ...init,
        credentials: "include" as const,
        cache: "no-store" as const,
        headers: {
          Accept: "application/json",
          ...(init.body ? { "Content-Type": "application/json" } : {}),
        },
      };
      response = await transport(path, options);
    } catch (error) {
      if (init.signal?.aborted) throw error;
      throw new AdminEventApiError(
        0,
        "NETWORK_ERROR",
        "Không thể kết nối. Kiểm tra mạng rồi thử lại.",
      );
    }
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const parsed = errorSchema.safeParse(body);
      const error = parsed.success ? parsed.data.error : null;
      throw new AdminEventApiError(
        response.status,
        error?.code,
        response.status >= 500 ? undefined : error?.message,
        response.status >= 500 ? [] : error?.details,
      );
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success)
      throw new AdminEventApiError(
        502,
        "INVALID_RESPONSE",
        "Dữ liệu phản hồi chưa hợp lệ. Vui lòng thử lại.",
      );
    return parsed.data;
  }
  const path = (id: string) => `/api/admin/events/${encodeURIComponent(id)}`;
  return {
    list: (
      page: number,
      status: EventStatus | "all",
      signal?: AbortSignal,
      limit = 10,
    ) =>
      request(
        `/api/admin/events?page=${page}&limit=${limit}&status=${status}`,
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
    registrations: (id: string, page: number, signal?: AbortSignal) =>
      request(
        `${path(id)}/registrations?page=${page}&limit=20`,
        registrationListSchema,
        { signal },
      ),
  };
}
export type AdminEventsApi = ReturnType<typeof createAdminEventsApi>;
export const adminEventsApi = createAdminEventsApi();
