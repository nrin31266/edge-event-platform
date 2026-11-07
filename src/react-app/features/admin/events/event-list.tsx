import { useCallback } from "react";
import { RiAddLine, RiEditLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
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
import { formatEventDate, formatEventTime } from "../../events/format";
import { adminEventsApi, statusLabels, type EventStatus } from "./api";
import { adminEventHref } from "./navigation";
import { useAdminRequest } from "./use-admin-request";
import {
  AdminHeading,
  AdminLoading,
  AdminRequestError,
  AdminEmpty,
  AdminPagination,
  EventBadge,
} from "./event-ui";

export function AdminEventList({
  page,
  status,
}: {
  page: number;
  status: EventStatus | "all";
}) {
  const load = useCallback(
    (signal: AbortSignal) => adminEventsApi.list(page, status, signal),
    [page, status],
  );
  const { state, retry } = useAdminRequest(load);
  const create = (
    <Button nativeButton={false} render={<a href="/admin/events/new" />}>
      <RiAddLine aria-hidden="true" data-icon="inline-start" />
      Tạo sự kiện
    </Button>
  );
  return (
    <>
      <AdminHeading
        title="Quản lý sự kiện"
        description="Từ bản nháp đến ngày diễn ra. Xem thông tin, cập nhật lịch và theo dõi danh sách đăng ký."
      >
        {create}
      </AdminHeading>
      <form
        action="/admin/events"
        method="get"
        className="flex flex-wrap items-end gap-3"
      >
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
        <Button type="submit" variant="outline">
          Áp dụng
        </Button>
        {state.status === "success" ? (
          <p role="status" className="py-2 text-sm text-muted-foreground">
            {state.data.pagination.total.toLocaleString("vi-VN")} sự kiện
          </p>
        ) : null}
      </form>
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
            <div className="min-w-0 rounded-2xl border">
              <Table>
                <TableCaption className="sr-only">
                  Sự kiện trong hệ thống, bao gồm bản nháp và sự kiện đã đóng.
                </TableCaption>
                <TableHeader>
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
                        <a
                          href={adminEventHref(event.id)}
                          className="block max-w-72 whitespace-normal break-words font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          {event.title}
                        </a>
                        <p className="mt-1 max-w-72 whitespace-normal break-words text-xs text-muted-foreground">
                          {event.location}
                        </p>
                      </TableCell>
                      <TableCell>
                        <EventBadge status={event.status} />
                      </TableCell>
                      <TableCell>
                        <p>{formatEventDate(event.startTime)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatEventTime(event.startTime)} –{" "}
                          {formatEventTime(event.endTime)} (VN)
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
                            render={<a href={adminEventHref(event.id)} />}
                          >
                            Chi tiết
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Chỉnh sửa ${event.title}`}
                            nativeButton={false}
                            render={
                              <a href={adminEventHref(event.id, "edit")} />
                            }
                          >
                            <RiEditLine aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <AdminPagination
            pagination={state.data.pagination}
            href={`/admin/events?status=${status}`}
          />
        </>
      )}
    </>
  );
}
