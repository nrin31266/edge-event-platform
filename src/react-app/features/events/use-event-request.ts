import { useEffect, useState } from "react";
import { EventApiError } from "./api";

type RequestState<T> =
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; notFound: boolean };

export function useEventRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<RequestState<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt intentionally restarts a failed request when the user retries.
  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: "success", data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            status: "error",
            notFound: error instanceof EventApiError && error.status === 404,
          });
        }
      },
    );
    return () => controller.abort();
  }, [load, attempt]);
  return { state, retry: () => setAttempt((previous) => previous + 1) };
}
