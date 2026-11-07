import { z } from "zod";
import { API_ERROR_CODES } from "../../../shared/types/api";

const errorSchema = z.object({
  error: z.object({
    code: z.enum(API_ERROR_CODES),
    message: z.string(),
    details: z
      .array(z.object({ path: z.string(), message: z.string() }))
      .optional(),
  }),
});
export class AdminApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code = "INTERNAL_ERROR",
    message = "Chưa thể hoàn tất yêu cầu. Vui lòng thử lại.",
    public readonly details: { path: string; message: string }[] = [],
  ) {
    super(message);
  }
}

export function createAdminRequest(transport: typeof fetch) {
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
      throw new AdminApiError(
        0,
        "NETWORK_ERROR",
        "Không thể kết nối. Kiểm tra mạng rồi thử lại.",
      );
    }
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const parsed = errorSchema.safeParse(body);
      const error = parsed.success ? parsed.data.error : null;
      throw new AdminApiError(
        response.status,
        error?.code,
        response.status >= 500 ? undefined : error?.message,
        response.status >= 500 ? [] : error?.details,
      );
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success)
      throw new AdminApiError(
        502,
        "INVALID_RESPONSE",
        "Dữ liệu phản hồi chưa hợp lệ. Vui lòng thử lại.",
      );
    return parsed.data;
  }
  return request;
}
