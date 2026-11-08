import { Link } from "react-router";
import {
  RiArrowRightLine,
  RiCalendarLine,
  RiMapPinLine,
} from "@remixicon/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { PublicEvent } from "./api";
import { formatEventDate, formatEventSchedule } from "./format";
import { EventCover } from "./event-cover";
import { eventContextSearch } from "./navigation";

export function EventAvailability({
  event,
}: {
  event: Pick<PublicEvent, "endTime" | "isFull">;
}) {
  return (
    <Badge
      variant={
        event.endTime <= Date.now() || event.isFull ? "secondary" : "default"
      }
    >
      {event.endTime <= Date.now()
        ? "Đã kết thúc đăng ký"
        : event.isFull
          ? "Hết chỗ"
          : "Còn chỗ"}
    </Badge>
  );
}

export function EventDateStamp({ timestamp }: { timestamp: number }) {
  const date = formatEventDate(timestamp);
  return (
    <time
      dateTime={new Date(timestamp).toISOString()}
      className="flex size-20 shrink-0 flex-col items-center justify-center rounded-2xl border border-primary/15 bg-primary/5 text-primary"
    >
      <span className="sr-only">{date}</span>
      <span
        aria-hidden="true"
        className="text-3xl font-semibold leading-none tabular-nums"
      >
        {date.slice(0, 2)}
      </span>
      <span aria-hidden="true" className="mt-2 text-xs font-medium">
        {date.slice(3)}
      </span>
    </time>
  );
}

export function EventCard({
  event,
  page,
  view = "grid",
}: {
  event: PublicEvent;
  page: number;
  view?: "grid" | "list";
}) {
  const href = `/events/${encodeURIComponent(event.slug)}${eventContextSearch(page, window.location.search)}`;
  if (view === "list")
    return (
      <article className="flex min-w-0 items-start gap-4 rounded-xl border p-4 sm:items-center sm:gap-6 sm:p-5">
        <EventCover
          compact
          imageUrl={event.imageUrl}
          title={event.title}
          startTime={event.startTime}
          className="aspect-square w-24 shrink-0 rounded-lg sm:w-36"
        />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          <EventAvailability event={event} />
          <h3 className="text-lg font-semibold leading-snug break-words sm:text-xl">
            <Link to={href} className="hover:text-primary hover:underline">
              {event.title}
            </Link>
          </h3>
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <RiCalendarLine
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <span>{formatEventSchedule(event.startTime, event.endTime)}</span>
          </p>
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <RiMapPinLine
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0"
            />
            <span className="min-w-0 break-words">{event.location}</span>
          </p>
          <Link
            to={href}
            className="mt-1 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            Xem chi tiết
          </Link>
        </div>
        <p className="hidden shrink-0 text-sm text-muted-foreground lg:block">
          {event.isFull ? "Hết chỗ" : `${event.remainingSpots} chỗ còn lại`}
        </p>
      </article>
    );
  return (
    <article className="min-w-0">
      <Card className="h-full overflow-hidden pt-0 transition-shadow hover:shadow-md">
        <EventCover
          imageUrl={event.imageUrl}
          title={event.title}
          startTime={event.startTime}
        />
        <CardHeader className="gap-5">
          <div className="flex items-start justify-between gap-3">
            <EventAvailability event={event} />
          </div>
          <CardTitle className="min-w-0">
            <h3 className="text-xl font-semibold leading-snug break-words">
              {event.title}
            </h3>
          </CardTitle>
          {event.description?.trim() ? (
            <CardDescription className="min-w-0">
              <p className="line-clamp-2 min-h-10 leading-relaxed break-words">
                {event.description?.trim() ||
                  "Thông tin mô tả đang được cập nhật."}
              </p>
            </CardDescription>
          ) : null}
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-3">
          <p className="flex items-start gap-3">
            <RiCalendarLine
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <span className="text-sm leading-relaxed">
              {formatEventSchedule(event.startTime, event.endTime)}
            </span>
          </p>
          <p className="flex items-start gap-3">
            <RiMapPinLine
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <span className="min-w-0 break-words">{event.location}</span>
          </p>
        </CardContent>
        <CardFooter className="flex-col items-stretch gap-4">
          <Separator />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {event.isFull ? (
                "Đã đủ lượt đăng ký"
              ) : (
                <>
                  <strong className="font-semibold text-foreground tabular-nums">
                    {event.remainingSpots.toLocaleString("vi-VN")}
                  </strong>{" "}
                  chỗ còn lại
                </>
              )}
            </p>
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <Link to={href} aria-label={`Xem chi tiết: ${event.title}`} />
              }
            >
              Chi tiết
              <RiArrowRightLine aria-hidden="true" data-icon="inline-end" />
            </Button>
          </div>
        </CardFooter>
      </Card>
    </article>
  );
}
