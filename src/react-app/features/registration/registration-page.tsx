import { useCallback, useState } from "react";
import {
  RiArrowLeftLine,
  RiCalendarLine,
  RiMapPinLine,
  RiTicketLine,
} from "@remixicon/react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { fetchEvent } from "@/features/events/api";
import {
  EventAvailability,
  EventDateStamp,
} from "@/features/events/event-card";
import {
  EventEmpty,
  EventError,
  EventLoading,
} from "@/features/events/event-feedback";
import { formatEventDate, formatEventTime } from "@/features/events/format";
import { useEventRequest } from "@/features/events/use-event-request";
import type { RegistrationReceipt } from "./api";
import { RegistrationForm } from "./registration-form";
import { RegistrationSuccess } from "./registration-success";

export function RegistrationPage({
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
  const [receipt, setReceipt] = useState<RegistrationReceipt | null>(null);
  const backUrl = `/events/${encodeURIComponent(slug)}?page=${page}`;
  if (receipt)
    return <RegistrationSuccess receipt={receipt} backUrl={backUrl} />;
  return (
    <div className="flex flex-col gap-8 pb-14">
      <nav aria-label="Điều hướng đăng ký">
        <Button
          variant="ghost"
          nativeButton={false}
          render={<a href={backUrl} />}
        >
          <RiArrowLeftLine aria-hidden="true" data-icon="inline-start" />
          Quay lại sự kiện
        </Button>
      </nav>
      <header className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
          Đăng ký tham dự
        </h1>
        <p className="leading-relaxed text-muted-foreground">
          Điền thông tin người tham dự để nhận mã vé và link truy cập vé riêng
          của bạn.
        </p>
      </header>
      {state.status === "loading" ? (
        <EventLoading detail />
      ) : state.status === "error" ? (
        state.notFound ? (
          <EventEmpty
            title="Không tìm thấy sự kiện"
            description="Sự kiện không tồn tại hoặc chưa được công bố. Hãy chọn một sự kiện khác."
            href={`/events?page=${page}`}
          />
        ) : (
          <EventError retry={retry} />
        )
      ) : state.data.isFull ? (
        <EventEmpty
          title="Sự kiện đã hết chỗ"
          description="Số lượt đăng ký đã đạt sức chứa tối đa. Hiện không thể đăng ký thêm."
          href={backUrl}
          action="Quay lại sự kiện"
        />
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
          <RegistrationForm
            event={state.data}
            backUrl={backUrl}
            onSuccess={setReceipt}
          />
          <aside aria-label="Sự kiện bạn đăng ký" className="min-w-0">
            <Card>
              <CardHeader className="gap-4">
                <div className="flex items-center justify-between gap-3">
                  <EventDateStamp timestamp={state.data.startTime} />
                  <EventAvailability event={state.data} />
                </div>
                <CardTitle className="min-w-0">
                  <h2 className="break-words">{state.data.title}</h2>
                </CardTitle>
                <CardDescription>
                  Thông tin sự kiện bạn đang đăng ký.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <p className="flex items-start gap-3">
                  <RiCalendarLine
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  />
                  <span>
                    {formatEventTime(state.data.startTime)} ·{" "}
                    {formatEventDate(state.data.startTime)}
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
                  <span className="min-w-0 break-words">
                    {state.data.location}
                  </span>
                </p>
                <Separator />
                <p className="flex items-center gap-3">
                  <RiTicketLine
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                  />
                  <span>
                    <strong className="tabular-nums">
                      {state.data.remainingSpots.toLocaleString("vi-VN")}
                    </strong>{" "}
                    chỗ còn lại
                  </span>
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Chỗ được xác nhận sau khi đăng ký thành công. Số chỗ có thể
                  thay đổi trong lúc bạn điền form.
                </p>
              </CardContent>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
