import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { ZodType } from "zod";
import type { ApiErrorCode, ApiErrorResponse } from "../../shared/types/api";

export function apiError(
  c: Context,
  status: ContentfulStatusCode,
  code: ApiErrorCode,
  message: string,
  details?: ApiErrorResponse["error"]["details"],
) {
  return c.json(
    {
      error: { code, message, ...(details?.length ? { details } : {}) },
    } satisfies ApiErrorResponse,
    status,
  );
}

export async function parseJson<T>(c: Context, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    throw new HTTPException(400, {
      res: apiError(c, 400, "INVALID_JSON", "Nội dung JSON không hợp lệ"),
    });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new HTTPException(400, {
      res: apiError(
        c,
        400,
        "VALIDATION_ERROR",
        "Dữ liệu không hợp lệ",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      ),
    });
  }
  return parsed.data;
}
