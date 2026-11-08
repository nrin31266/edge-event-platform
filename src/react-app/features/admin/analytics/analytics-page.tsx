import { Form, Link } from "react-router";
import { useCallback } from "react";
import { RiRefreshLine, RiArrowRightLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { adminEventsApi } from "../events/api";
import {
  AdminHeading,
  AdminLoading,
  AdminEmpty,
  AdminRequestError,
  AdminPagination,
} from "../admin-ui";
import { EventBadge } from "../events/event-ui";
import { useAdminRequest } from "../use-admin-request";
import { EventNav } from "../events/event-nav";
import { adminEventHref } from "../events/navigation";
import { analyticsHref, parseAnalyticsQuery } from "./navigation";
import { formatAnalyticsSlot } from "./format";
import { AnalyticsReport } from "./analytics-report";

export function AnalyticsPage() {
  const { eventId, page } = parseAnalyticsQuery(new URL(window.location.href));
  const load = useCallback(
    (signal: AbortSignal) => adminEventsApi.list(page, "all", signal, 50),
    [page],
  );
  const { state, retry } = useAdminRequest(load);
  return (
    <>
      <AdminHeading title="Thống kê tham dự" />
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Chọn sự kiện</CardTitle>
          <CardDescription>
            Thống kê theo toàn bộ dữ liệu hiện có của một sự kiện.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex min-w-0 flex-col gap-5">
          {state.status === "loading" ? (
            <AdminLoading />
          ) : state.status === "error" ? (
            <AdminRequestError error={state.error} retry={retry} />
          ) : state.data.pagination.total === 0 ? (
            <AdminEmpty
              title="Chưa có sự kiện để thống kê"
              description="Sau khi tạo sự kiện, bạn có thể chọn sự kiện tại đây để theo dõi tham dự."
            />
          ) : (
            <>
              <Form
                action="/admin/analytics"
                method="get"
                className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Label htmlFor="analytics-event">Sự kiện</Label>
                  <NativeSelect
                    key={`${page}:${eventId}`}
                    id="analytics-event"
                    name="eventId"
                    defaultValue={eventId}
                    required
                    className="w-full min-w-0"
                  >
                    <NativeSelectOption value="" disabled>
                      Chọn sự kiện cần xem
                    </NativeSelectOption>
                    {eventId &&
                    !state.data.events.some((event) => event.id === eventId) ? (
                      <NativeSelectOption value={eventId}>
                        Sự kiện đang chọn ({eventId})
                      </NativeSelectOption>
                    ) : null}
                    {state.data.events.map((event) => (
                      <NativeSelectOption key={event.id} value={event.id}>
                        {event.title}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
                <input type="hidden" name="page" value={page} />
                <Button type="submit">
                  Xem thống kê
                  <RiArrowRightLine aria-hidden="true" data-icon="inline-end" />
                </Button>
              </Form>
              <p className="text-xs text-muted-foreground">
                Danh sách chọn: trang {state.data.pagination.page} /{" "}
                {state.data.pagination.totalPages}, tổng{" "}
                {state.data.pagination.total} sự kiện.
              </p>
              <AdminPagination
                pagination={state.data.pagination}
                href={analyticsHref(eventId)}
              />
            </>
          )}
        </CardContent>
      </Card>
      {state.status === "success" ? (
        eventId ? (
          <SelectedAnalytics key={eventId} id={eventId} />
        ) : state.data.pagination.total > 0 ? (
          <AdminEmpty
            title="Chọn sự kiện để bắt đầu"
            description="Các chỉ số và biểu đồ tham dự sẽ xuất hiện sau khi bạn chọn một sự kiện và nhấn Xem thống kê."
          />
        ) : null
      ) : null}
    </>
  );
}

function SelectedAnalytics({ id }: { id: string }) {
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [analytics, event] = await Promise.all([
        adminEventsApi.analytics(id, signal),
        adminEventsApi.get(id, signal),
      ]);
      return { analytics, event };
    },
    [id],
  );
  const { state, retry, loadedAt, isRefreshing } = useAdminRequest(load);
  if (state.status === "loading") return <AdminLoading />;
  if (state.status === "error")
    return <AdminRequestError error={state.error} retry={retry} />;
  const { analytics, event } = state.data;
  return (
    <>
      <EventNav id={id} active="analytics" />
      {loadedAt ? (
        <p className="text-xs text-muted-foreground">
          Đã tải thành công lúc {formatAnalyticsSlot(loadedAt)} (UTC+7)
        </p>
      ) : null}
      <section
        aria-label="Sự kiện đang thống kê"
        className="flex min-w-0 flex-wrap items-start justify-between gap-5 rounded-xl border bg-muted/20 p-5 sm:p-6"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <EventBadge status={analytics.event.status} />
          <h2 className="break-words text-2xl font-semibold tracking-tight">
            {analytics.event.title}
          </h2>
          <p className="break-words text-sm text-muted-foreground">
            {event.location}
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {formatAnalyticsSlot(event.startTime)} —{" "}
            {formatAnalyticsSlot(event.endTime)} (UTC+7)
          </p>
          <Link
            to={adminEventHref(id)}
            className="self-start rounded-md text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            Chi tiết sự kiện
          </Link>
        </div>
        <Button
          variant="outline"
          onClick={retry}
          disabled={isRefreshing}
          aria-busy={isRefreshing}
        >
          <RiRefreshLine
            aria-hidden="true"
            data-icon="inline-start"
            className={
              isRefreshing ? "animate-spin motion-reduce:animate-none" : ""
            }
          />
          Làm mới dữ liệu
        </Button>
      </section>
      <AnalyticsReport data={analytics} />
    </>
  );
}
