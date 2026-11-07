import { useCallback } from "react";
import {
  RiArrowLeftLine,
  RiCalendarLine,
  RiMapPinLine,
  RiGroupLine,
  RiInformationLine,
  RiTicketLine,
} from "@remixicon/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { fetchEvent } from "./api";
import { EventAvailability, EventDateStamp } from "./event-card";
import { EventEmpty, EventError, EventLoading } from "./event-feedback";
import { formatEventDate, formatEventTime } from "./format";
import { useEventRequest } from "./use-event-request";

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
  const backUrl = `/events?page=${page}#event-list`;
  const event = state.status === "success" ? state.data : null;
  return (
    <div className="flex flex-col gap-8 pb-14">
      <nav aria-label="Điều hướng sự kiện">
        <Button
          variant="ghost"
          nativeButton={false}
          render={<a href={backUrl} />}
        >
          <RiArrowLeftLine aria-hidden="true" data-icon="inline-start" />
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
              description="Đường dẫn có thể đã thay đổi. Hãy quay về danh sách để chọn một sự kiện khác."
              href={backUrl}
            />
          ) : (
            <EventError retry={retry} />
          )}
        </>
      ) : event ? (
        <>
          <header className="flex flex-col gap-6 border-b pb-8 sm:pb-10">
            <div className="flex items-center gap-5">
              <EventDateStamp timestamp={event.startTime} />
              <EventAvailability event={event} />
            </div>
            <h1 className="max-w-4xl text-3xl font-semibold leading-tight tracking-tight break-words text-balance sm:text-5xl">
              {event.title}
            </h1>
            <p className="flex items-start gap-2 text-muted-foreground">
              <RiMapPinLine
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0"
              />
              <span className="min-w-0 break-words">{event.location}</span>
            </p>
          </header>
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14">
            <article className="flex min-w-0 flex-col gap-9">
              <section
                aria-labelledby="event-about"
                className="flex flex-col gap-4"
              >
                <h2
                  id="event-about"
                  className="text-2xl font-semibold tracking-tight"
                >
                  Về sự kiện
                </h2>
                <p className="max-w-prose leading-8 whitespace-pre-wrap break-words">
                  {event.description?.trim() ||
                    "Thông tin mô tả đang được cập nhật."}
                </p>
              </section>
              <Separator />
              <section
                aria-labelledby="event-info"
                className="flex flex-col gap-6"
              >
                <h2
                  id="event-info"
                  className="text-2xl font-semibold tracking-tight"
                >
                  Thông tin tham dự
                </h2>
                <dl className="grid gap-7 sm:grid-cols-2">
                  <div className="flex gap-3">
                    <RiCalendarLine
                      aria-hidden="true"
                      className="mt-1 size-5 shrink-0 text-primary"
                    />
                    <div className="flex flex-col gap-1">
                      <dt className="text-sm text-muted-foreground">Bắt đầu</dt>
                      <dd>
                        <time
                          dateTime={new Date(event.startTime).toISOString()}
                          className="font-medium"
                        >
                          {formatEventTime(event.startTime)} ·{" "}
                          {formatEventDate(event.startTime)}
                        </time>
                      </dd>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <RiCalendarLine
                      aria-hidden="true"
                      className="mt-1 size-5 shrink-0 text-primary"
                    />
                    <div className="flex flex-col gap-1">
                      <dt className="text-sm text-muted-foreground">
                        Kết thúc
                      </dt>
                      <dd>
                        <time
                          dateTime={new Date(event.endTime).toISOString()}
                          className="font-medium"
                        >
                          {formatEventTime(event.endTime)} ·{" "}
                          {formatEventDate(event.endTime)}
                        </time>
                      </dd>
                    </div>
                  </div>
                  <div className="flex min-w-0 gap-3 sm:col-span-2">
                    <RiMapPinLine
                      aria-hidden="true"
                      className="mt-1 size-5 shrink-0 text-primary"
                    />
                    <div className="flex min-w-0 flex-col gap-1">
                      <dt className="text-sm text-muted-foreground">
                        Địa điểm
                      </dt>
                      <dd className="font-medium break-words">
                        {event.location}
                      </dd>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <RiGroupLine
                      aria-hidden="true"
                      className="mt-1 size-5 shrink-0 text-primary"
                    />
                    <div className="flex flex-col gap-1">
                      <dt className="text-sm text-muted-foreground">
                        Sức chứa tối đa
                      </dt>
                      <dd className="font-medium">
                        {event.maxCapacity.toLocaleString("vi-VN")} người
                      </dd>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <RiTicketLine
                      aria-hidden="true"
                      className="mt-1 size-5 shrink-0 text-primary"
                    />
                    <div className="flex flex-col gap-1">
                      <dt className="text-sm text-muted-foreground">
                        Lượt đăng ký hiện tại
                      </dt>
                      <dd className="font-medium">
                        {event.currentRegistrations.toLocaleString("vi-VN")}{" "}
                        lượt
                      </dd>
                    </div>
                  </div>
                </dl>
                <p className="text-sm text-muted-foreground">
                  Tất cả thời gian hiển thị theo giờ Việt Nam (UTC+7).
                </p>
              </section>
              <p className="text-xs text-muted-foreground">
                Thông tin sự kiện được tạo ngày{" "}
                {formatEventDate(event.createdAt)}.
              </p>
            </article>
            <aside aria-label="Đăng ký tham dự" className="min-w-0">
              <Card>
                <CardHeader>
                  <CardTitle>
                    <h2>Đăng ký tham dự</h2>
                  </CardTitle>
                  <CardDescription>
                    Theo dõi tình trạng chỗ trước khi tham gia.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-6">
                  <div className="flex items-baseline gap-2">
                    <strong className="text-4xl font-semibold tabular-nums">
                      {event.remainingSpots.toLocaleString("vi-VN")}
                    </strong>
                    <span className="text-muted-foreground">chỗ còn lại</span>
                  </div>
                  <Separator />
                  <Alert role="note">
                    <RiInformationLine aria-hidden="true" />
                    <AlertTitle>
                      {event.isFull
                        ? "Sự kiện đã hết chỗ"
                        : "Đăng ký tham dự sự kiện"}
                    </AlertTitle>
                    <AlertDescription id="registration-reason">
                      {event.isFull
                        ? "Số lượt đăng ký đã đạt sức chứa tối đa. Hiện không thể đăng ký thêm."
                        : "Điền thông tin người tham dự để đăng ký. Chỗ sẽ được xác nhận khi đăng ký thành công."}
                    </AlertDescription>
                  </Alert>
                </CardContent>
                <CardFooter>
                  {event.isFull ? (
                    <Button
                      size="lg"
                      disabled
                      aria-describedby="registration-reason"
                      className="w-full"
                    >
                      <RiTicketLine
                        aria-hidden="true"
                        data-icon="inline-start"
                      />
                      Đã hết chỗ
                    </Button>
                  ) : (
                    <Button
                      size="lg"
                      nativeButton={false}
                      aria-describedby="registration-reason"
                      className="w-full"
                      render={
                        <a
                          href={`/events/${encodeURIComponent(event.slug)}/register?page=${page}`}
                        />
                      }
                    >
                      <RiTicketLine
                        aria-hidden="true"
                        data-icon="inline-start"
                      />
                      Đăng ký ngay
                    </Button>
                  )}
                </CardFooter>
              </Card>
            </aside>
          </div>
        </>
      ) : null}
    </div>
  );
}
