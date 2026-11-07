import { useEffect, useState } from "react";
import { AdminEventApiError } from "./api";

export type AdminRequestState<T> =
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; error: AdminEventApiError };

export async function runAdminRequest<T>(
  load: (signal: AbortSignal) => Promise<T>,
  signal: AbortSignal,
  publish: (state: AdminRequestState<T>) => void,
) {
  publish({ status: "loading" });
  try {
    const data = await load(signal);
    if (!signal.aborted) publish({ status: "success", data });
  } catch (cause) {
    if (!signal.aborted)
      publish({
        status: "error",
        error:
          cause instanceof AdminEventApiError
            ? cause
            : new AdminEventApiError(0),
      });
  }
}
export function useAdminRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<AdminRequestState<T>>({
    status: "loading",
  });
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: an explicit retry starts a fresh request.
  useEffect(() => {
    const controller = new AbortController();
    void runAdminRequest(load, controller.signal, setState);
    return () => controller.abort();
  }, [load, attempt]);
  return { state, retry: () => setAttempt((value) => value + 1) };
}
