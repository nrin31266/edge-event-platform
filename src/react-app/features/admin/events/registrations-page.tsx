import { RefreshButton } from "@/components/refresh-button";
import { Link, Form } from "react-router";
import { useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { EventNav } from "./event-nav";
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
import { adminEventsApi } from "./api";
import { adminEventHref } from "./navigation";
import { useAdminRequest } from "../use-admin-request";
import {
  AdminHeading,
  AdminLoading,
  AdminRequestError,
  AdminEmpty,
  AdminPagination,
} from "../admin-ui";

const registrationLabels = {
  confirmed: "Đã xác nhận",
  checked_in: "Đã check-in",
  cancelled: "Đã hủy",
};
export function AdminRegistrations({ id, page }: { id: string; page: number }) {
  const params = new URLSearchParams(window.location.search);
  const query = params.get("q") ?? "";
  const status = params.get("status") ?? "all";
  // The registrations endpoint returns an empty list even for an unknown event;
  // also load the event so a missing ID is correctly presented as 404.
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [event, list] = await Promise.all([
        adminEventsApi.get(id, signal),
        adminEventsApi.registrations(id, page, signal, query, status),
      ]);
      return { event, ...list };
    },
    [id, page, query, status],
  );
  const { state, retry, loadedAt, isRefreshing } = useAdminRequest(load);
  return (
    <>
      <AdminHeading
        title="Người đăng ký"
        description={
          state.status === "success"
            ? state.data.event.title
            : "Danh sách đăng ký của sự kiện."
        }
      >
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to={adminEventHref(id)} />}
        >
          Quay lại sự kiện
        </Button>
      </AdminHeading>
      <EventNav id={id} active="registrations" />
      <Form
        key={`${query}:${status}`}
        action={adminEventHref(id, "registrations")}
        className="flex flex-wrap items-end gap-3"
      >
        <Field className="max-w-md">
          <FieldLabel htmlFor="registration-search">
            Tìm người tham dự
          </FieldLabel>
          <Input
            id="registration-search"
            name="q"
            defaultValue={query}
            maxLength={100}
            placeholder="Tên, email hoặc mã vé"
          />
        </Field>
        <Field className="w-auto">
          <FieldLabel htmlFor="registration-status">Trạng thái vé</FieldLabel>
          <NativeSelect
            id="registration-status"
            name="status"
            defaultValue={status}
          >
            <NativeSelectOption value="all">Tất cả vé</NativeSelectOption>
            {Object.entries(registrationLabels).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Button type="submit" variant="outline">
          Áp dụng
        </Button>
        <RefreshButton onClick={retry} busy={isRefreshing} />
        {query || status !== "all" ? (
          <Button
            variant="ghost"
            nativeButton={false}
            render={<Link to={adminEventHref(id, "registrations")} />}
          >
            Xóa bộ lọc
          </Button>
        ) : null}
      </Form>
      {state.status === "loading" ? (
        <AdminLoading />
      ) : state.status === "error" ? (
        <AdminRequestError error={state.error} retry={retry} />
      ) : (
        <>
          <p role="status" className="text-sm text-muted-foreground">
            {state.data.pagination.total.toLocaleString("vi-VN")} đăng ký
            {status === "all" ? ", bao gồm vé đã hủy." : " phù hợp bộ lọc."}
            {loadedAt ? ` · Đã tải lúc ${formatEventTime(loadedAt)} (VN)` : ""}
          </p>
          {state.data.registrations.length === 0 ? (
            <AdminEmpty
              title={
                state.data.pagination.total > 0
                  ? "Trang này chưa có đăng ký"
                  : "Chưa có người đăng ký"
              }
              description="Các đăng ký sẽ xuất hiện tại đây khi người tham dự hoàn tất đăng ký sự kiện."
            />
          ) : (
            <>
              <ul className="grid gap-3 md:hidden" aria-label="Người đăng ký">
                {state.data.registrations.map((registration) => (
                  <li
                    key={registration.id}
                    className="grid gap-3 rounded-xl border p-5 text-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 break-words font-semibold">
                        {registration.attendeeName}
                      </p>
                      <Badge
                        variant={
                          registration.status === "cancelled"
                            ? "outline"
                            : "secondary"
                        }
                      >
                        {registrationLabels[registration.status]}
                      </Badge>
                    </div>
                    <div className="grid gap-1 text-muted-foreground">
                      <p className="break-all">{registration.attendeeEmail}</p>
                      {registration.attendeePhone ? (
                        <p>{registration.attendeePhone}</p>
                      ) : null}
                    </div>
                    <dl className="grid gap-2 border-t pt-3">
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">Mã vé</dt>
                        <dd>{registration.ticketCode}</dd>
                      </div>
                      <div className="flex flex-wrap justify-between gap-1">
                        <dt className="text-muted-foreground">Đăng ký (VN)</dt>
                        <dd>
                          {formatEventDate(registration.createdAt)} ·{" "}
                          {formatEventTime(registration.createdAt)}
                        </dd>
                      </div>
                      {registration.checkedInAt !== null ? (
                        <div className="flex flex-wrap justify-between gap-1">
                          <dt className="text-muted-foreground">
                            Check-in (VN)
                          </dt>
                          <dd>
                            {formatEventDate(registration.checkedInAt)} ·{" "}
                            {formatEventTime(registration.checkedInAt)}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  </li>
                ))}
              </ul>
              <div className="hidden min-w-0 rounded-xl border md:block">
                <Table>
                  <TableCaption className="sr-only">
                    Người đăng ký. Ngày giờ theo múi giờ Việt Nam.
                  </TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Người tham dự</TableHead>
                      <TableHead>Liên hệ</TableHead>
                      <TableHead>Mã vé</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead>Ngày đăng ký (VN)</TableHead>
                      <TableHead>Check-in (VN)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {state.data.registrations.map((registration) => (
                      <TableRow key={registration.id}>
                        <TableCell className="max-w-60 whitespace-normal break-words font-medium">
                          {registration.attendeeName}
                        </TableCell>
                        <TableCell>
                          <p className="max-w-64 whitespace-normal break-all">
                            {registration.attendeeEmail}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {registration.attendeePhone ||
                              "Không cung cấp số điện thoại"}
                          </p>
                        </TableCell>
                        <TableCell>{registration.ticketCode}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              registration.status === "cancelled"
                                ? "outline"
                                : "secondary"
                            }
                          >
                            {registrationLabels[registration.status]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {formatEventDate(registration.createdAt)}
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatEventTime(registration.createdAt)}
                          </p>
                        </TableCell>
                        <TableCell>
                          {registration.checkedInAt === null ? (
                            "Chưa check-in"
                          ) : (
                            <>
                              {formatEventDate(registration.checkedInAt)}
                              <p className="mt-1 text-xs text-muted-foreground">
                                {formatEventTime(registration.checkedInAt)}
                              </p>
                            </>
                          )}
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
            href={`${adminEventHref(id, "registrations")}?q=${encodeURIComponent(query)}&status=${encodeURIComponent(status)}`}
          />
        </>
      )}
    </>
  );
}
