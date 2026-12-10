import { Link } from "react-router";
import {
  RiCalendarLine,
  RiMapPinLine,
  RiTicketLine,
  RiFileTextLine,
  RiExternalLinkLine,
} from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { PublicEvent } from "./api";
import { EventAvailability } from "./event-card";
import { EventCover } from "./event-cover";
import { formatEventSchedule } from "./format";

type EventDetailsData = Pick<
  PublicEvent,
  | "title"
  | "description"
  | "imageUrl"
  | "location"
  | "startTime"
  | "endTime"
  | "remainingSpots"
  | "isFull"
>;

export function EventDetails({
  event,
  registrationHref,
}: {
  event: EventDetailsData;
  registrationHref?: string;
}) {
  const ended = event.endTime <= Date.now();
  const isDemo = event.title.startsWith("[Demo] ");
  const description =
    event.description?.trim() || "Thông tin mô tả đang được cập nhật.";
  const reference = /\n\nNguồn: (https:\/\/\S+)$/u.exec(description);
  const source =
    reference && URL.canParse(reference[1]) ? new URL(reference[1]) : null;
  const showSource = source && !source.username && !source.password;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-x-8">
      <EventCover
        imageUrl={event.imageUrl}
        title={event.title}
        startTime={event.startTime}
        className="order-2 aspect-[2.4] rounded-xl lg:order-none lg:aspect-[16/10]"
      />
      <section
        aria-label="Thông tin tham dự"
        className="flex min-w-0 flex-col gap-6 rounded-xl border bg-card p-5 sm:p-7 lg:sticky lg:top-6 lg:row-span-2"
      >
        <div className="flex flex-col items-start gap-4">
          <EventAvailability event={event} />
          <h1 className="text-3xl font-bold leading-tight tracking-tight break-words sm:text-4xl">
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
              <dd className="mt-1 break-words font-medium">{event.location}</dd>
            </div>
          </div>
        </dl>
        <Separator />
        <div className="flex flex-col gap-4 rounded-lg bg-secondary p-4">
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
                {isDemo ? "chỗ demo còn lại" : "chỗ còn lại"}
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
              nativeButton={!registrationHref}
              disabled={!registrationHref}
              render={
                registrationHref ? <Link to={registrationHref} /> : undefined
              }
            >
              <RiTicketLine aria-hidden="true" />
              {isDemo ? "Đăng ký vé demo" : "Đăng ký ngay"}
            </Button>
          )}
        </div>
      </section>
      <section
        aria-labelledby="event-about"
        className="order-3 min-w-0 rounded-xl border bg-card p-5 sm:p-7 lg:order-none"
      >
        <h2
          id="event-about"
          className="mb-4 flex items-center gap-2 text-xl font-semibold"
        >
          <RiFileTextLine
            aria-hidden="true"
            className="size-5 text-muted-foreground"
          />
          Về sự kiện
        </h2>
        <p className="max-w-prose whitespace-pre-wrap break-words leading-8 text-muted-foreground">
          {showSource ? description.slice(0, reference?.index) : description}
        </p>
        {showSource ? (
          <a
            href={source.href}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            Xem nguồn sự kiện (tab mới)
            <RiExternalLinkLine
              aria-hidden="true"
              className="size-4 shrink-0"
            />
          </a>
        ) : null}
      </section>
    </div>
  );
}
