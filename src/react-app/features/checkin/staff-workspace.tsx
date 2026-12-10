import { AutoFilterForm } from "@/components/auto-filter-form";
import { useAdminRequest } from "../admin/use-admin-request";
import { RefreshButton } from "@/components/refresh-button";
import { Link } from "react-router";
import { useCallback, useState } from "react";
import { z } from "zod";
import {
  RiCalendarEventLine,
  RiQrScan2Line,
  RiMapPinLine,
  RiArrowLeftLine,
  RiRefreshLine,
} from "@remixicon/react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import { RiSearchLine, RiCloseLine } from "@remixicon/react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import {
  AdminHeading,
  AdminLoading,
  AdminEmpty,
  AdminPagination,
} from "../admin/admin-ui";
import { eventSchema, paginationSchema } from "../admin/events/api";
import { createAdminRequest, AdminApiError } from "../admin/api";
import { EventCover } from "../events/event-cover";
import { formatEventDate, formatEventTime } from "../events/format";
import { StaffScanner } from "./staff-scanner";

const staffEventSchema = eventSchema
  .pick({
    id: true,
    title: true,
    slug: true,
    imageUrl: true,
    location: true,
    startTime: true,
    endTime: true,
    status: true,
    maxCapacity: true,
    currentRegistrations: true,
  })
  .extend({ checkedIn: z.number().int().nonnegative() });
const listSchema = z.object({
  events: z.array(staffEventSchema),
  pagination: paginationSchema,
});
const request = createAdminRequest((...args) => globalThis.fetch(...args));
type Event = z.infer<typeof staffEventSchema>;

export function StaffWorkspace({
  onExpired,
  canScan,
}: {
  onExpired: () => void;
  canScan: () => boolean;
}) {
  const url = new URL(window.location.href);
  const route = /^\/staff\/events\/([^/]+)\/check-in\/?$/.exec(url.pathname);
  let eventId = "";
  try {
    eventId = route ? decodeURIComponent(route[1]) : "";
  } catch {
    eventId = "";
  }
  const query = url.searchParams.get("q") ?? "";
  const page = Math.max(
    1,
    Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1,
  );
  const [forbidden, setForbidden] = useState(false);
  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        return eventId
          ? await request(
              `/api/staff/events/${encodeURIComponent(eventId)}`,
              staffEventSchema,
              { signal },
            )
          : await request(
              `/api/staff/events?page=${page}&q=${encodeURIComponent(query)}`,
              listSchema,
              { signal },
            );
      } catch (error) {
        if (
          !signal.aborted &&
          error instanceof AdminApiError &&
          error.status === 401
        )
          onExpired();
        throw error;
      }
    },
    [eventId, page, query, onExpired],
  );
  const {
    state,
    retry: reload,
    isRefreshing,
  } = useAdminRequest<z.infer<typeof listSchema> | Event>(load);
  const retry = () => {
    setForbidden(false);
    reload();
  };
  const error = forbidden
    ? new AdminApiError(
        403,
        "FORBIDDEN",
        "Quyền soát vé đã bị gỡ. Liên hệ Admin để được phân công lại.",
      )
    : state.status === "error"
      ? state.error
      : null;
  const data = state.status === "success" ? state.data : null;
  const errorView = error ? (
    <div className="flex flex-col items-start gap-4">
      <Alert variant="destructive">
        <AlertTitle>
          {error.status === 403
            ? "Phân công không còn khả dụng"
            : "Chưa thể mở sự kiện"}
        </AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-3">
        <Button onClick={retry} variant="outline">
          Tải lại quyền
        </Button>
        <Button nativeButton={false} render={<Link to="/staff" />}>
          Về sự kiện được giao
        </Button>
      </div>
    </div>
  ) : null;
  if (eventId && error) return errorView;
  if (eventId && !data) return <AdminLoading layout="detail" />;
  if (data && !("events" in data))
    return (
      <section aria-label="Bàn soát vé" className="flex min-w-0 flex-col gap-4">
        <header className="flex min-w-0 items-start gap-2">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Đổi sự kiện"
            className="shrink-0"
            nativeButton={false}
            render={<Link to="/staff" />}
          >
            <RiArrowLeftLine aria-hidden="true" data-icon="inline-start" />
          </Button>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h1 className="line-clamp-2 break-words text-xl font-bold tracking-tight">
              {data.title}
            </h1>
            <p className="break-words text-xs text-muted-foreground">
              {data.location}
            </p>
            <p role="status" className="text-xs text-muted-foreground">
              {canScan()
                ? "Staff đã xác thực"
                : "Tạm khóa · Đang xác minh phiên"}
            </p>
          </div>
          <Button
            variant="outline"
            size="icon"
            className="shrink-0"
            aria-label="Làm mới sự kiện"
            onClick={retry}
            disabled={isRefreshing}
            aria-busy={isRefreshing}
          >
            <RiRefreshLine
              aria-hidden="true"
              className={
                isRefreshing ? "animate-spin motion-reduce:animate-none" : ""
              }
            />
          </Button>
        </header>
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:gap-8">
          <div className="min-w-0">
            <StaffScanner
              key={data.id}
              eventId={data.id}
              canScan={canScan}
              onExpired={onExpired}
              onSuccess={reload}
              onForbidden={() => setForbidden(true)}
            />
          </div>
          <aside
            className="flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-4 sm:p-6"
            aria-label="Thông tin sự kiện"
          >
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm text-muted-foreground">Đăng ký</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">
                  {data.currentRegistrations}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Đã check-in</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">
                  {data.checkedIn}
                </dd>
              </div>
            </dl>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {formatEventDate(data.startTime)} ·{" "}
              {formatEventTime(data.startTime)} →{" "}
              {formatEventDate(data.endTime)} · {formatEventTime(data.endTime)}{" "}
              (VN)
            </p>
          </aside>
        </div>
      </section>
    );
  return (
    <>
      <AdminHeading title="Sự kiện được giao" icon={RiCalendarEventLine}>
        <RefreshButton onClick={retry} busy={isRefreshing} />
      </AdminHeading>
      <AutoFilterForm
        action="/staff"
        className="flex flex-wrap items-end gap-3"
      >
        <Field className="min-w-0 basis-full sm:max-w-md sm:flex-1 sm:basis-auto">
          <FieldLabel htmlFor="staff-event-search">Tìm sự kiện</FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <RiSearchLine aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              id="staff-event-search"
              type="search"
              autoComplete="off"
              name="q"
              defaultValue={query}
              maxLength={100}
              placeholder="Tên sự kiện hoặc địa điểm"
            />
          </InputGroup>
        </Field>
        {query ? (
          <Button
            variant="ghost"
            nativeButton={false}
            render={<Link to="/staff" />}
          >
            <RiCloseLine aria-hidden="true" data-icon="inline-start" />
            Xóa bộ lọc
          </Button>
        ) : null}
      </AutoFilterForm>
      {error ? (
        errorView
      ) : !data ? (
        <AdminLoading layout="cards" />
      ) : (
        <>
          <p role="status" className="text-sm text-muted-foreground">
            {data.pagination.total} sự kiện đã công bố trong phạm vi được giao
          </p>
          {data.events.length ? (
            <div className="grid gap-5 md:grid-cols-2">
              {data.events.map((event) => (
                <Card key={event.id}>
                  <CardHeader>
                    <div className="flex items-start gap-3">
                      <EventCover
                        compact
                        imageUrl={event.imageUrl}
                        title={event.title}
                        startTime={event.startTime}
                        className="w-24 shrink-0 rounded-lg sm:w-28"
                      />
                      <div className="grid min-w-0 gap-1.5">
                        <CardTitle className="break-words font-bold">
                          {event.title}
                        </CardTitle>
                        <Badge variant="secondary">
                          {event.endTime <= Date.now()
                            ? "Đã qua lịch"
                            : event.startTime <= Date.now()
                              ? "Đang diễn ra"
                              : "Sắp diễn ra"}
                        </Badge>
                      </div>
                    </div>
                    <CardDescription>
                      {formatEventDate(event.startTime)} ·{" "}
                      {formatEventTime(event.startTime)} →{" "}
                      {formatEventDate(event.endTime)} ·{" "}
                      {formatEventTime(event.endTime)} (VN)
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    <p className="flex items-start gap-2 text-sm">
                      <RiMapPinLine
                        aria-hidden="true"
                        className="size-4 shrink-0"
                      />
                      {event.location}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {event.checkedIn} đã check-in /{" "}
                      {event.currentRegistrations} đăng ký
                    </p>
                  </CardContent>
                  <CardFooter>
                    <Button
                      className="w-full"
                      nativeButton={false}
                      render={
                        <Link
                          to={`/staff/events/${encodeURIComponent(event.id)}/check-in`}
                        />
                      }
                    >
                      <RiQrScan2Line
                        aria-hidden="true"
                        data-icon="inline-start"
                      />
                      Mở bàn soát vé
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          ) : (
            <AdminEmpty
              title="Chưa có sự kiện phù hợp"
              description="Bạn chỉ thấy sự kiện đã công bố được Admin phân công. Liên hệ Admin hoặc tải lại khi có phân công mới."
            />
          )}
          <AdminPagination
            pagination={data.pagination}
            href={`/staff?q=${encodeURIComponent(query)}`}
          />
        </>
      )}
    </>
  );
}
