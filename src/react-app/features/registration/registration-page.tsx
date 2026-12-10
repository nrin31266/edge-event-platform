import { Link } from "react-router";
import { useCallback, useState } from "react";
import {
  RiArrowLeftLine,
  RiCalendarLine,
  RiMapPinLine,
  RiTicketLine,
} from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { fetchEvent } from "@/features/events/api";
import { EventAvailability } from "@/features/events/event-card";
import {
  EventEmpty,
  EventError,
  EventLoading,
} from "@/features/events/event-feedback";
import {
  formatEventSchedule,
  formatRemainingTickets,
} from "@/features/events/format";
import { useEventRequest } from "@/features/events/use-event-request";
import type { RegistrationReceipt } from "./api";
import { RegistrationForm } from "./registration-form";
import { RegistrationSuccess } from "./registration-success";
import { EventCover } from "../events/event-cover";
import { eventContextSearch } from "../events/navigation";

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
  const [confirmation, setConfirmation] = useState<{
    receipt: RegistrationReceipt;
    schedule: string;
  } | null>(null);
  const backUrl = `/events/${encodeURIComponent(slug)}${eventContextSearch(page, window.location.search)}`;
  if (confirmation)
    return <RegistrationSuccess {...confirmation} backUrl={backUrl} />;
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 pb-14">
      <nav aria-label="Điều hướng đăng ký">
        <Button
          variant="ghost"
          nativeButton={false}
          render={<Link to={backUrl} />}
        >
          <RiArrowLeftLine aria-hidden="true" data-icon="inline-start" />
          Quay lại sự kiện
        </Button>
      </nav>
      <header className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Đăng ký tham dự
        </h1>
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
      ) : state.data.isFull || state.data.endTime <= Date.now() ? (
        <EventEmpty
          title={
            state.data.endTime <= Date.now()
              ? "Sự kiện đã kết thúc đăng ký"
              : "Sự kiện đã hết chỗ"
          }
          description="Hiện không thể đăng ký thêm. Bạn có thể quay lại để chọn sự kiện khác."
          href={backUrl}
          action="Quay lại sự kiện"
        />
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
          <aside
            aria-label="Sự kiện bạn đăng ký"
            className="min-w-0 lg:sticky lg:top-6 lg:order-2"
          >
            <Card className="overflow-hidden border pt-0">
              <EventCover
                imageUrl={state.data.imageUrl}
                title={state.data.title}
                startTime={state.data.startTime}
                className="hidden max-h-40 lg:block"
              />
              <CardHeader className="gap-4">
                <div className="flex items-center gap-3 pt-6 lg:pt-0">
                  <EventAvailability event={state.data} />
                </div>
                <CardTitle className="min-w-0">
                  <h2 className="break-words">{state.data.title}</h2>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <p className="flex items-start gap-3">
                  <RiCalendarLine
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  />
                  <span>
                    {formatEventSchedule(
                      state.data.startTime,
                      state.data.endTime,
                    )}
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
                  <span className="font-semibold tabular-nums">
                    {formatRemainingTickets(
                      state.data.remainingSpots,
                      state.data.maxCapacity,
                    )}
                  </span>
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Chỗ được xác nhận sau khi đăng ký thành công. Số chỗ có thể
                  thay đổi trong lúc bạn điền form.
                </p>
              </CardContent>
            </Card>
          </aside>
          <div className="min-w-0 lg:order-1">
            <RegistrationForm
              event={state.data}
              backUrl={backUrl}
              onSuccess={(receipt) =>
                setConfirmation({
                  receipt,
                  schedule: formatEventSchedule(
                    receipt.startTime,
                    state.data.endTime,
                  ),
                })
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
