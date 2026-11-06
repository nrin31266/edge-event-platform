import {
  RiArrowRightLine,
  RiCalendarLine,
  RiMapPinLine,
  RiGroupLine,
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
import { formatEventDate, formatEventTime } from "./format";

export function EventAvailability({ event }: { event: PublicEvent }) {
  return (
    <Badge variant={event.isFull ? "secondary" : "default"}>
      {event.isFull ? "Hết chỗ" : "Còn chỗ"}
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
}: {
  event: PublicEvent;
  page: number;
}) {
  return (
    <article className="min-w-0">
      <Card className="h-full">
        <CardHeader className="gap-5">
          <div className="flex items-start justify-between gap-3">
            <EventDateStamp timestamp={event.startTime} />
            <EventAvailability event={event} />
          </div>
          <CardTitle className="min-w-0">
            <h3 className="text-xl font-semibold leading-snug break-words">
              {event.title}
            </h3>
          </CardTitle>
          <CardDescription className="min-w-0">
            <p className="line-clamp-2 min-h-10 leading-relaxed break-words">
              {event.description?.trim() ||
                "Thông tin mô tả đang được cập nhật."}
            </p>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-3">
          <p className="flex items-start gap-3">
            <RiCalendarLine
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <span>
              {formatEventDate(event.startTime)} ·{" "}
              {formatEventTime(event.startTime)}
              <span className="block text-xs text-muted-foreground">
                Giờ Việt Nam (UTC+7)
              </span>
            </span>
          </p>
          <p className="flex items-start gap-3">
            <RiMapPinLine
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <span className="min-w-0 break-words">{event.location}</span>
          </p>
          <p className="flex items-start gap-3">
            <RiGroupLine
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <span>
              Sức chứa {event.maxCapacity.toLocaleString("vi-VN")} người
            </span>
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
                <a
                  href={`/events/${encodeURIComponent(event.slug)}?page=${page}`}
                  aria-label={`Xem chi tiết: ${event.title}`}
                />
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
