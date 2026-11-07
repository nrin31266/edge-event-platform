import { useCallback, useEffect, useState } from "react";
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
  const [result, setResult] = useState<{
    load: typeof load;
    state: AdminRequestState<T>;
  }>({ load, state: { status: "loading" } });
  const [isRefreshing, setRefreshing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: an explicit retry starts a fresh request.
  useEffect(() => {
    const controller = new AbortController();
    setRefreshing(true);
    void runAdminRequest(load, controller.signal, (next) => {
      setResult((previous) =>
        next.status === "loading" &&
        previous.load === load &&
        previous.state.status === "success"
          ? previous
          : { load, state: next },
      );
      if (next.status === "success") setLoadedAt(Date.now());
    }).finally(() => {
      if (!controller.signal.aborted) setRefreshing(false);
    });
    return () => controller.abort();
  }, [load, attempt]);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const state: AdminRequestState<T> =
    result.load === load ? result.state : { status: "loading" };
  return {
    state,
    loadedAt,
    isRefreshing,
    retry,
  };
}
