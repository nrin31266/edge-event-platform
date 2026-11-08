import { useCallback, useEffect, useRef, useState } from "react";
import { AdminApiError } from "./api";

export type AdminRequestState<T> =
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; error: AdminApiError };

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
        error: cause instanceof AdminApiError ? cause : new AdminApiError(0),
      });
  }
}
export function useAdminRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<{
    load: typeof load;
    state: AdminRequestState<T>;
    data?: T;
  }>({ load, state: { status: "loading" } });
  const [isRefreshing, setRefreshing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const revision = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: an explicit retry starts a fresh request.
  useEffect(() => {
    const controller = new AbortController();
    const current = ++revision.current;
    setRefreshing(true);
    void runAdminRequest(load, controller.signal, (next) => {
      if (current !== revision.current) return;
      setResult((previous) =>
        next.status === "loading" &&
        previous.load === load &&
        previous.state.status === "success"
          ? previous
          : {
              load,
              state: next,
              data:
                next.status === "success"
                  ? next.data
                  : previous.load === load
                    ? previous.data
                    : undefined,
            },
      );
      if (next.status === "success") setLoadedAt(Date.now());
    }).finally(() => {
      if (!controller.signal.aborted && current === revision.current)
        setRefreshing(false);
    });
    return () => controller.abort();
  }, [load, attempt]);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const setData = useCallback(
    (data: T) => {
      // A completed mutation supersedes any read started before it.
      revision.current++;
      setResult({ load, state: { status: "success", data }, data });
      setLoadedAt(Date.now());
      setRefreshing(false);
    },
    [load],
  );
  const state: AdminRequestState<T> =
    result.load === load ? result.state : { status: "loading" };
  return {
    state,
    data: result.load === load ? result.data : undefined,
    setData,
    loadedAt,
    isRefreshing,
    retry,
  };
}
