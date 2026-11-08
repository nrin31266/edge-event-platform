import { Link } from "react-router";
import { lazy, Suspense, useCallback, useEffect, useRef } from "react";
import {
  RiArrowLeftLine,
  RiEditLine,
  RiCalendarEventLine,
  RiTimeLine,
  RiMapPinLine,
  RiGroupLine,
  RiTicketLine,
  RiArmchairLine,
  RiFileTextLine,
  RiQrScan2Line,
  RiExternalLinkLine,
  RiHistoryLine,
} from "@remixicon/react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { formatEventDate, formatEventTime } from "../../events/format";
import { adminEventsApi } from "./api";
import { AdminHeading, AdminLoading, AdminRequestError } from "../admin-ui";
import { EventBadge } from "./event-ui";
import { useAdminRequest } from "../use-admin-request";
import { adminEventHref } from "./navigation";
import { AdminEventForm } from "./event-form";
import { EventAssignments } from "./event-assignments";
import { AdminRegistrations } from "./registrations-page";
import { DeleteEvent } from "./delete-event";
import { EventNav } from "./event-nav";

const EventAnalytics = lazy(() =>
  import("../analytics/analytics-page").then((module) => ({
    default: module.EventAnalytics,
  })),
);

export function AdminEventDetail({
  id,
  tab = "detail",
  page = 1,
}: {
  id: string;
  tab?: "detail" | "edit" | "staff" | "registrations" | "analytics";
  page?: number;
}) {
  const edit = tab === "edit";
  const load = useCallback(
    (signal: AbortSignal) => adminEventsApi.get(id, signal),
    [id],
  );
  const { state, data: event, setData, retry } = useAdminRequest(load);
  const previousTab = useRef(tab);
  useEffect(() => {
    const previous = previousTab.current;
    previousTab.current = tab;
    if (previous !== tab && tab === "detail") retry();
  }, [tab, retry]);
  if (
    state.status === "error" &&
    (!event || [401, 403].includes(state.error.status))
  )
    return <AdminRequestError error={state.error} retry={retry} />;
  if (!event) return <AdminLoading layout="detail" />;
  const isDeleted = event.deletedAt != null;
  const items = [
    {
      label: "Bắt đầu",
      value: `${formatEventDate(event.startTime)} · ${formatEventTime(event.startTime)}`,
      icon: RiCalendarEventLine,
    },
    {
      label: "Kết thúc",
      value: `${formatEventDate(event.endTime)} · ${formatEventTime(event.endTime)}`,
      icon: RiTimeLine,
    },
    { label: "Địa điểm", value: event.location, icon: RiMapPinLine },
    {
      label: "Sức chứa",
      value: `${event.maxCapacity.toLocaleString("vi-VN")} người`,
      icon: RiGroupLine,
    },
    {
      label: "Đăng ký hiện tại",
      value: event.currentRegistrations.toLocaleString("vi-VN"),
      icon: RiTicketLine,
    },
    {
      label: "Số chỗ còn lại",
      value: Math.max(
        0,
        event.maxCapacity - event.currentRegistrations,
      ).toLocaleString("vi-VN"),
      icon: RiArmchairLine,
    },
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
      <AdminHeading
        icon={RiCalendarEventLine}
        title={edit ? "Chỉnh sửa sự kiện" : event.title}
      >
        {!edit && !isDeleted ? (
          <>
            <DeleteEvent event={event} onDeleted={setData} />
            <Button
              nativeButton={false}
              render={<Link to={adminEventHref(id, "edit")} />}
            >
              <RiEditLine aria-hidden="true" data-icon="inline-start" />
              Chỉnh sửa
            </Button>
          </>
        ) : null}
      </AdminHeading>
      {isDeleted ? (
        <p role="status" className="rounded-xl border bg-muted/40 p-4 text-sm">
          Sự kiện đã xoá. Đăng ký, phân công và lịch sử được giữ lại để tra cứu.
        </p>
      ) : null}
      <EventNav id={id} active={edit ? "detail" : tab} />
      {state.status === "error" ? (
        <AdminRequestError error={state.error} retry={retry} />
      ) : null}
      {edit && !isDeleted ? (
        <AdminEventForm event={event} onSaved={setData} />
      ) : tab === "staff" ? (
        <EventAssignments id={id} readOnly={isDeleted} />
      ) : tab === "registrations" ? (
        <AdminRegistrations id={id} page={page} />
      ) : tab === "analytics" ? (
        <Suspense fallback={<AdminLoading />}>
          <EventAnalytics id={id} />
        </Suspense>
      ) : (
        <>
          <div className="flex flex-wrap gap-3">
            <EventBadge status={event.status} deleted={isDeleted} />
            {event.currentRegistrations >= event.maxCapacity ? (
              <span className="text-sm text-muted-foreground">Đã hết chỗ</span>
            ) : null}
          </div>
          <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>
                  <h2>Lịch và thông tin sự kiện</h2>
                </CardTitle>
                <CardDescription>
                  Thời gian theo giờ Việt Nam (UTC+7).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
                  {items.map(({ label, value, icon: Icon }) => (
                    <div
                      key={label}
                      className="grid min-w-0 grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5"
                    >
                      <Icon
                        aria-hidden="true"
                        className="row-span-2 mt-0.5 size-5 text-muted-foreground"
                      />
                      <dt className="text-sm text-muted-foreground">{label}</dt>
                      <dd className="col-start-2 break-words font-medium">
                        {value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <RiFileTextLine
                    aria-hidden="true"
                    className="size-5 text-muted-foreground"
                  />
                  <h2>Mô tả</h2>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="max-w-prose whitespace-pre-wrap break-words text-sm leading-7">
                  {event.description?.trim() ||
                    "Chưa có mô tả cho sự kiện này."}
                </p>
              </CardContent>
            </Card>
          </div>
          <div className="flex flex-wrap items-start gap-x-6 gap-y-2 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
            <RiHistoryLine aria-hidden="true" className="size-4 shrink-0" />
            <p>
              Ngày tạo: {formatEventDate(event.createdAt)} ·{" "}
              {formatEventTime(event.createdAt)}
            </p>
            <p>
              Cập nhật gần nhất: {formatEventDate(event.updatedAt)} ·{" "}
              {formatEventTime(event.updatedAt)}
            </p>
          </div>
          {!isDeleted && event.status === "published" ? (
            <div className="flex flex-wrap gap-3">
              <Button
                nativeButton={false}
                render={
                  <Link
                    to={`/staff/events/${encodeURIComponent(id)}/check-in`}
                  />
                }
              >
                <RiQrScan2Line aria-hidden="true" data-icon="inline-start" />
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
                <RiExternalLinkLine
                  aria-hidden="true"
                  data-icon="inline-start"
                />
                Xem trang sự kiện công khai
              </Button>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
