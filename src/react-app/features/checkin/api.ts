import type { ApiErrorResponse } from "../../../shared/types/api";

export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(path, { cache: "no-store", ...options });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | (Partial<ApiErrorResponse> & { message?: string })
      | null;
    throw new RequestError(
      response.status,
      body?.error?.message ?? body?.message ?? "Không thể hoàn tất yêu cầu.",
    );
  }
  return response.json();
}

export function postJson<T>(path: string, body: object) {
  return request<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
