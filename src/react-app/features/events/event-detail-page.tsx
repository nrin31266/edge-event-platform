import { Link } from "react-router";
import { useCallback } from "react";
import {
  RiArrowLeftLine,
  RiCalendarLine,
  RiMapPinLine,
  RiTicketLine,
} from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { fetchEvent } from "./api";
import { EventAvailability } from "./event-card";
import { EventEmpty, EventError, EventLoading } from "./event-feedback";
import { formatEventSchedule } from "./format";
import { useEventRequest } from "./use-event-request";
import { EventCover } from "./event-cover";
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
  const ended = event ? event.endTime <= Date.now() : false;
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
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-x-12">
          <EventCover
            imageUrl={event.imageUrl}
            title={event.title}
            startTime={event.startTime}
            className="aspect-[16/10] rounded-2xl"
          />
          <section
            aria-label="Thông tin tham dự"
            className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-6 lg:row-span-2"
          >
            <div className="flex flex-col items-start gap-4">
              <EventAvailability event={event} />
              <h1 className="text-3xl font-semibold leading-tight tracking-tight break-words sm:text-4xl">
                {event.title}
              </h1>
            </div>
            <dl className="flex flex-col gap-5">
              <div className="flex gap-3">
                <RiCalendarLine
                  className="mt-1 size-5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-sm text-muted-foreground">Thời gian</dt>
                  <dd className="mt-1 font-medium leading-relaxed">
                    {formatEventSchedule(event.startTime, event.endTime)}
                    <span className="mt-1 block text-xs font-normal text-muted-foreground">
                      Giờ Việt Nam (UTC+7)
                    </span>
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <RiMapPinLine
                  className="mt-1 size-5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <dt className="text-sm text-muted-foreground">Địa điểm</dt>
                  <dd className="mt-1 break-words font-medium">
                    {event.location}
                  </dd>
                </div>
              </div>
            </dl>
            <Separator />
            <div className="flex flex-col gap-4 rounded-xl border bg-muted/30 p-5">
              <p className="text-sm text-muted-foreground">
                {ended ? (
                  "Đăng ký đã đóng"
                ) : event.isFull ? (
                  "Đã hết chỗ"
                ) : (
                  <>
                    <strong className="text-2xl font-semibold text-foreground tabular-nums">
                      {event.remainingSpots.toLocaleString("vi-VN")}
                    </strong>{" "}
                    chỗ còn lại
                  </>
                )}
              </p>
              {ended || event.isFull ? (
                <Button size="lg" className="w-full" disabled>
                  {ended ? "Đã đóng đăng ký" : "Đã hết chỗ"}
                </Button>
              ) : (
                <Button
                  size="lg"
                  className="w-full"
                  nativeButton={false}
                  render={
                    <Link
                      to={`/events/${encodeURIComponent(event.slug)}/register${context}`}
                    />
                  }
                >
                  <RiTicketLine aria-hidden="true" />
                  Đăng ký ngay
                </Button>
              )}
            </div>
          </section>
          <section
            aria-labelledby="event-about"
            className="min-w-0 border-t pt-6"
          >
            <h2 id="event-about" className="mb-4 text-xl font-semibold">
              Về sự kiện
            </h2>
            <p className="max-w-prose whitespace-pre-wrap break-words leading-8 text-muted-foreground">
              {event.description?.trim() ||
                "Thông tin mô tả đang được cập nhật."}
            </p>
          </section>
        </div>
      ) : null}
    </div>
  );
}
