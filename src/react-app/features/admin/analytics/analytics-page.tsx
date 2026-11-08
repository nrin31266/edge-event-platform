import { RiBarChart2Line } from "@remixicon/react";
import { AutoFilterForm } from "@/components/auto-filter-form";
import { Link } from "react-router";
import { useCallback } from "react";
import { RiRefreshLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
      <AdminHeading title="Thống kê tham dự" icon={RiBarChart2Line} />
      <Card className="min-w-0 gap-3 py-4">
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
              <AutoFilterForm
                action="/admin/analytics"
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
              </AutoFilterForm>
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
          <EventAnalytics key={eventId} id={eventId} showTitle />
        ) : state.data.pagination.total > 0 ? (
          <AdminEmpty
            title="Chọn sự kiện để bắt đầu"
            description="Các chỉ số và biểu đồ tham dự sẽ xuất hiện sau khi bạn chọn một sự kiện."
          />
        ) : null
      ) : null}
    </>
  );
}

export function EventAnalytics({
  id,
  showTitle = false,
}: {
  id: string;
  showTitle?: boolean;
}) {
  const load = useCallback(
    (signal: AbortSignal) => adminEventsApi.analytics(id, signal),
    [id],
  );
  const { state, retry, loadedAt, isRefreshing } = useAdminRequest(load);
  if (state.status === "loading") return <AdminLoading />;
  if (state.status === "error")
    return <AdminRequestError error={state.error} retry={retry} />;
  return (
    <>
      <section
        aria-label="Sự kiện đang thống kê"
        className="flex min-w-0 flex-wrap items-center justify-between gap-3"
      >
        <div className="grid min-w-0 gap-2">
          {showTitle ? (
            <>
              <EventBadge status={state.data.event.status} />
              <Link
                to={adminEventHref(id)}
                className="break-words text-xl font-semibold hover:underline"
              >
                {state.data.event.title}
              </Link>
            </>
          ) : null}
          <p className="text-xs text-muted-foreground">
            {loadedAt
              ? `Cập nhật ${formatAnalyticsSlot(loadedAt)} (UTC+7)`
              : "Dữ liệu tham dự"}
          </p>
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
      <AnalyticsReport data={state.data} />
    </>
  );
}
