import { Link } from "react-router";
import { useCallback } from "react";
import { RiArrowLeftLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { fetchEvent } from "./api";
import { EventEmpty, EventError, EventLoading } from "./event-feedback";
import { useEventRequest } from "./use-event-request";
import { EventDetails } from "./event-details";
import { eventContextSearch } from "./navigation";

export function EventDetailPage({
  slug,
  page,
}: {
  slug: string;
  page: number;
}) {
  const load = useCallback(
    (signal: AbortSignal) => fetchEvent(slug, signal),
    [slug],
  );
  const { state, retry } = useEventRequest(load);
  const context = eventContextSearch(page, window.location.search);
  const backUrl = `/events${context}#event-list`;
  const event = state.status === "success" ? state.data : null;
  return (
    <div className="flex flex-col gap-7 pb-14">
      <nav aria-label="Điều hướng sự kiện">
        <Button
          variant="ghost"
          className="-ml-3"
          nativeButton={false}
          render={<Link to={backUrl} />}
        >
          <RiArrowLeftLine aria-hidden="true" />
          Danh sách sự kiện
        </Button>
      </nav>
      {state.status === "loading" ? (
        <>
          <h1 className="sr-only">Chi tiết sự kiện</h1>
          <EventLoading detail />
        </>
      ) : state.status === "error" ? (
        <>
          <h1 className="text-3xl font-semibold">
            {state.notFound ? "Không tìm thấy sự kiện" : "Chi tiết sự kiện"}
          </h1>
          {state.notFound ? (
            <EventEmpty
              title="Sự kiện không tồn tại hoặc chưa được công bố"
              description="Quay về danh sách để chọn một sự kiện khác."
              href={backUrl}
            />
          ) : (
            <EventError retry={retry} />
          )}
        </>
      ) : event ? (
        <EventDetails
          event={event}
          registrationHref={`/events/${encodeURIComponent(event.slug)}/register${context}`}
        />
      ) : null}
    </div>
  );
}
