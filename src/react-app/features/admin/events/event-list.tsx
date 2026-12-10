import { AutoFilterForm } from "@/components/auto-filter-form";
import { RefreshButton } from "@/components/refresh-button";
import { Link } from "react-router";
import { useCallback } from "react";
import { RiAddLine, RiEditLine, RiCalendarEventLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import { RiSearchLine, RiCloseLine } from "@remixicon/react";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from "@/components/ui/table";
import {
  formatEventDate,
  formatEventTime,
  formatEventSchedule,
} from "../../events/format";
import { adminEventsApi, statusLabels, type EventFilter } from "./api";
import { adminEventHref } from "./navigation";
import { useAdminRequest } from "../use-admin-request";
import {
  AdminHeading,
  AdminLoading,
  AdminRequestError,
  AdminEmpty,
  AdminPagination,
} from "../admin-ui";
import { EventBadge } from "./event-ui";
import { EventCover } from "../../events/event-cover";

export function AdminEventList({
  page,
  status,
}: {
  page: number;
  status: EventFilter;
}) {
  const query = new URLSearchParams(window.location.search).get("q") ?? "";
  const load = useCallback(
    (signal: AbortSignal) =>
      adminEventsApi.list(page, status, signal, 10, query),
    [page, status, query],
  );
  const { state, retry, isRefreshing } = useAdminRequest(load);
  const create = (
    <Button nativeButton={false} render={<Link to="/admin/events/new" />}>
      <RiAddLine aria-hidden="true" data-icon="inline-start" />
      Tạo sự kiện
    </Button>
  );
  return (
    <>
      <AdminHeading title="Quản lý sự kiện" icon={RiCalendarEventLine}>
        {create}
      </AdminHeading>
      <AutoFilterForm
        action="/admin/events"
        className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-4"
      >
        <Field className="min-w-0 basis-full sm:max-w-md sm:flex-1 sm:basis-auto">
          <FieldLabel htmlFor="admin-event-search">Tìm sự kiện</FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <RiSearchLine aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              id="admin-event-search"
              type="search"
              autoComplete="off"
              name="q"
              defaultValue={query}
              maxLength={100}
              placeholder="Tên sự kiện hoặc địa điểm"
            />
          </InputGroup>
        </Field>
        <Field className="w-auto">
          <FieldLabel htmlFor="event-status-filter">Trạng thái</FieldLabel>
          <NativeSelect
            id="event-status-filter"
            name="status"
            defaultValue={status}
          >
            <NativeSelectOption value="all">
              Tất cả trạng thái
            </NativeSelectOption>
            {Object.entries(statusLabels).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <RefreshButton onClick={retry} busy={isRefreshing} />
        {status !== "all" || query ? (
          <Button
            variant="ghost"
            nativeButton={false}
            render={<Link to="/admin/events" />}
          >
            <RiCloseLine aria-hidden="true" data-icon="inline-start" />
            Xóa bộ lọc
          </Button>
        ) : null}
        {state.status === "success" ? (
          <p role="status" className="py-2 text-sm text-muted-foreground">
            {state.data.pagination.total.toLocaleString("vi-VN")} sự kiện
          </p>
        ) : null}
      </AutoFilterForm>
      {state.status === "loading" ? (
        <AdminLoading />
      ) : state.status === "error" ? (
        <AdminRequestError error={state.error} retry={retry} />
      ) : (
        <>
          {state.data.events.length === 0 ? (
            <AdminEmpty
              title={
                state.data.pagination.total > 0
                  ? "Trang này chưa có sự kiện"
                  : "Chưa có sự kiện phù hợp"
              }
              description="Đổi bộ lọc, quay về trang đầu hoặc tạo một sự kiện mới."
            >
              {create}
            </AdminEmpty>
          ) : (
            <>
              <ul
                className="grid gap-3 md:grid-cols-2 xl:hidden"
                aria-label="Sự kiện trong hệ thống"
              >
                {state.data.events.map((event) => (
                  <li
                    key={event.id}
                    className="grid gap-4 rounded-xl border bg-card p-5"
                  >
                    <div className="flex items-start gap-3">
                      <EventCover
                        compact
                        imageUrl={event.imageUrl}
                        title={event.title}
                        startTime={event.startTime}
                        className="w-24 shrink-0 rounded-lg sm:w-28"
                      />
                      <div className="grid min-w-0 gap-1.5">
                        <Link
                          to={adminEventHref(event.id)}
                          className="break-words font-semibold hover:text-primary hover:underline"
                        >
                          {event.title}
                        </Link>
                        <EventBadge
                          status={event.status}
                          deleted={event.deletedAt != null}
                        />
                      </div>
                    </div>
                    <div className="grid gap-1 text-sm text-muted-foreground">
                      <p>
                        {formatEventSchedule(event.startTime, event.endTime)}
                      </p>
                      <p className="break-words">{event.location}</p>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t pt-3">
                      <p className="text-sm tabular-nums">
                        {event.currentRegistrations} / {event.maxCapacity} đăng
                        ký
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        nativeButton={false}
                        render={<Link to={adminEventHref(event.id)} />}
                      >
                        Chi tiết
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden min-w-0 overflow-hidden rounded-xl border bg-card xl:block">
                <Table>
                  <TableCaption className="sr-only">
                    Sự kiện trong hệ thống, bao gồm bản nháp và sự kiện đã đóng.
                  </TableCaption>
                  <TableHeader className="bg-muted/70">
                    <TableRow>
                      <TableHead>Sự kiện</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead>Lịch diễn ra</TableHead>
                      <TableHead>Đăng ký / sức chứa</TableHead>
                      <TableHead>Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.data.events.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <EventCover
                              compact
                              imageUrl={event.imageUrl}
                              title={event.title}
                              startTime={event.startTime}
                              className="w-28 shrink-0 rounded-lg"
                            />
                            <div className="max-w-72 whitespace-normal break-words">
                              <Link
                                to={adminEventHref(event.id)}
                                className="font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                              >
                                {event.title}
                              </Link>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {event.location}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <EventBadge
                            status={event.status}
                            deleted={event.deletedAt != null}
                          />
                        </TableCell>
                        <TableCell>
                          <p>{formatEventDate(event.startTime)}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatEventTime(event.startTime)} –{" "}
                            {formatEventTime(event.endTime)} (VN)
                            {formatEventDate(event.endTime) !==
                            formatEventDate(event.startTime)
                              ? ` · kết thúc ${formatEventDate(event.endTime)}`
                              : ""}
                          </p>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          <p>
                            {event.currentRegistrations} / {event.maxCapacity}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {event.currentRegistrations >= event.maxCapacity
                              ? "Đã hết chỗ"
                              : `Còn ${event.maxCapacity - event.currentRegistrations} chỗ`}
                          </p>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              nativeButton={false}
                              render={<Link to={adminEventHref(event.id)} />}
                            >
                              Chi tiết
                            </Button>
                            {event.deletedAt == null ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Chỉnh sửa ${event.title}`}
                                nativeButton={false}
                                render={
                                  <Link to={adminEventHref(event.id, "edit")} />
                                }
                              >
                                <RiEditLine aria-hidden="true" />
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
          <AdminPagination
            pagination={state.data.pagination}
            href={`/admin/events?status=${status}&q=${encodeURIComponent(query)}`}
          />
        </>
      )}
    </>
  );
}
