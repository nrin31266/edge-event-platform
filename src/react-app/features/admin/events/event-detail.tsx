import { Link } from "react-router";
import { useCallback } from "react";
import { RiArrowLeftLine, RiEditLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { formatEventDate, formatEventTime } from "../../events/format";
import { adminEventsApi } from "./api";
import { AdminHeading, AdminLoading, AdminRequestError } from "../admin-ui";
import { EventBadge } from "./event-ui";
import { useAdminRequest } from "../use-admin-request";
import { adminEventHref } from "./navigation";
import { AdminEventForm } from "./event-form";
import { EventAssignments } from "./event-assignments";
import { EventNav } from "./event-nav";

export function AdminEventDetail({
  id,
  edit = false,
  staff = false,
}: {
  id: string;
  edit?: boolean;
  staff?: boolean;
}) {
  const load = useCallback(
    (signal: AbortSignal) => adminEventsApi.get(id, signal),
    [id],
  );
  const { state, retry } = useAdminRequest(load);
  if (state.status === "loading") return <AdminLoading layout="detail" />;
  if (state.status === "error")
    return <AdminRequestError error={state.error} retry={retry} />;
  const event = state.data;
  const items = [
    [
      "Bắt đầu",
      `${formatEventDate(event.startTime)} · ${formatEventTime(event.startTime)}`,
    ],
    [
      "Kết thúc",
      `${formatEventDate(event.endTime)} · ${formatEventTime(event.endTime)}`,
    ],
    ["Địa điểm", event.location],
    ["Sức chứa", `${event.maxCapacity} người`],
    ["Đăng ký hiện tại", String(event.currentRegistrations)],
    [
      "Số chỗ còn lại",
      String(Math.max(0, event.maxCapacity - event.currentRegistrations)),
    ],
    [
      "Ngày tạo",
      `${formatEventDate(event.createdAt)} · ${formatEventTime(event.createdAt)}`,
    ],
    [
      "Cập nhật gần nhất",
      `${formatEventDate(event.updatedAt)} · ${formatEventTime(event.updatedAt)}`,
    ],
  ];
  return (
    <>
      <Button
        variant="ghost"
        className="self-start"
        nativeButton={false}
        render={<Link to="/admin/events" />}
      >
        <RiArrowLeftLine aria-hidden="true" data-icon="inline-start" />
        Danh sách sự kiện
      </Button>
      <AdminHeading title={edit ? "Chỉnh sửa sự kiện" : event.title}>
        {!edit ? (
          <Button
            nativeButton={false}
            render={<Link to={adminEventHref(id, "edit")} />}
          >
            <RiEditLine aria-hidden="true" data-icon="inline-start" />
            Chỉnh sửa
          </Button>
        ) : null}
      </AdminHeading>
      {!edit ? <EventNav id={id} active={staff ? "staff" : "detail"} /> : null}
      {edit ? (
        <AdminEventForm key={event.updatedAt} event={event} />
      ) : staff ? (
        <EventAssignments id={id} />
      ) : (
        <>
          <div className="flex flex-wrap gap-3">
            <EventBadge status={event.status} />
            {event.currentRegistrations >= event.maxCapacity ? (
              <span className="text-sm text-muted-foreground">Đã hết chỗ</span>
            ) : null}
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Lịch và thông tin sự kiện</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
                {items.map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="mt-2 break-words font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Mô tả</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap break-words text-sm leading-7">
                {event.description || "Chưa có mô tả cho sự kiện này."}
              </p>
            </CardContent>
          </Card>
          {event.status === "published" ? (
            <div className="flex flex-wrap gap-3">
              <Button
                nativeButton={false}
                render={
                  <Link
                    to={`/staff/events/${encodeURIComponent(id)}/check-in`}
                  />
                }
              >
                Mở bàn soát vé
              </Button>
              <Button
                variant="outline"
                className="self-start"
                nativeButton={false}
                render={
                  <Link to={`/events/${encodeURIComponent(event.slug)}`} />
                }
              >
                Xem trang sự kiện công khai
              </Button>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
