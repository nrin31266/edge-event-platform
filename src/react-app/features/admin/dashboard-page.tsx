import { RiLayoutGridLine } from "@remixicon/react";
import { Link } from "react-router";
import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  RiAddLine,
  RiCalendarEventLine,
  RiTeamLine,
  RiTicketLine,
  RiCheckboxCircleLine,
  RiArrowRightLine,
} from "@remixicon/react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import { fetchDashboard } from "./dashboard-api";
import { useAdminRequest } from "./use-admin-request";
import { RefreshButton } from "@/components/refresh-button";
import {
  AdminHeading,
  AdminLoading,
  AdminRequestError,
  AdminEmpty,
} from "./admin-ui";
import {
  formatEventDate,
  formatEventTime,
  formatEventSchedule,
} from "../events/format";

const DashboardCharts = lazy(() =>
  import("./dashboard-charts").then((module) => ({
    default: module.DashboardCharts,
  })),
);

export function DashboardPage() {
  const { state, retry, isRefreshing } = useAdminRequest(fetchDashboard);
  return (
    <>
      <AdminHeading title="Tổng quan" icon={RiLayoutGridLine}>
        <RefreshButton onClick={retry} busy={isRefreshing} />
        <Button nativeButton={false} render={<Link to="/admin/events/new" />}>
          <RiAddLine aria-hidden="true" data-icon="inline-start" />
          Tạo sự kiện
        </Button>
      </AdminHeading>
      {state.status === "loading" ? (
        <AdminLoading layout="dashboard" />
      ) : state.status === "error" ? (
        <AdminRequestError error={state.error} retry={retry} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
            {[
              {
                label: "Sự kiện",
                value: state.data.summary.totalEvents,
                icon: RiCalendarEventLine,
                note: `${state.data.statusCounts.published} đã công bố`,
              },
              {
                label: "Đăng ký còn hiệu lực",
                value: state.data.summary.totalRegistrations,
                icon: RiTicketLine,
                note: "",
              },
              {
                label: "Đã check-in",
                value: state.data.summary.totalCheckedIn,
                icon: RiCheckboxCircleLine,
                note: "",
              },
              {
                label: "Nhân viên Staff",
                value: state.data.summary.totalStaff,
                icon: RiTeamLine,
                note: "",
              },
            ].map(({ label, value, icon: Icon, note }) => (
              <Card key={label} size="sm">
                <CardHeader className="flex min-h-10 flex-row items-start justify-between gap-2">
                  <CardDescription>{label}</CardDescription>
                  <Icon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                  />
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  <p className="text-3xl font-semibold tracking-tight tabular-nums">
                    {value.toLocaleString("vi-VN")}
                  </p>
                  {note ? (
                    <p className="text-xs text-muted-foreground">{note}</p>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
          <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
            <DashboardCharts data={state.data} />
          </Suspense>
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Sự kiện đang và sắp diễn ra</CardTitle>
              </CardHeader>
              <CardContent>
                {state.data.upcoming.length ? (
                  <>
                    <ul
                      className="divide-y md:hidden"
                      aria-label="Sự kiện sắp diễn ra"
                    >
                      {state.data.upcoming.map((event) => (
                        <li
                          key={event.id}
                          className="grid gap-2 py-4 first:pt-0 last:pb-0"
                        >
                          <Link
                            to={`/admin/events/${encodeURIComponent(event.id)}`}
                            className="break-words font-semibold hover:text-primary hover:underline"
                          >
                            {event.title}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {formatEventSchedule(
                              event.startTime,
                              event.endTime,
                            )}
                          </p>
                          <p className="break-words text-xs text-muted-foreground">
                            {event.location}
                          </p>
                          <p className="text-xs tabular-nums">
                            {event.currentRegistrations} / {event.maxCapacity}{" "}
                            đăng ký
                          </p>
                        </li>
                      ))}
                    </ul>
                    <div className="hidden md:block">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Sự kiện</TableHead>
                            <TableHead>Lịch diễn ra</TableHead>
                            <TableHead>Đăng ký</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {state.data.upcoming.map((event) => (
                            <TableRow key={event.id}>
                              <TableCell>
                                <Link
                                  className="font-semibold hover:text-primary hover:underline"
                                  to={`/admin/events/${encodeURIComponent(event.id)}`}
                                >
                                  {event.title}
                                </Link>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {event.location}
                                </p>
                              </TableCell>
                              <TableCell>
                                <p>{formatEventDate(event.startTime)}</p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {formatEventTime(event.startTime)} –{" "}
                                  {formatEventDate(event.startTime) !==
                                  formatEventDate(event.endTime)
                                    ? `${formatEventDate(event.endTime)} · `
                                    : ""}
                                  {formatEventTime(event.endTime)}
                                </p>
                              </TableCell>
                              <TableCell className="tabular-nums">
                                {event.currentRegistrations} /{" "}
                                {event.maxCapacity}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </>
                ) : (
                  <AdminEmpty
                    title="Chưa có lịch tiếp theo"
                    description="Công bố sự kiện để bắt đầu nhận đăng ký."
                  />
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Cần chuẩn bị</CardTitle>
                <CardDescription>
                  {state.data.statusCounts.draft} bản nháp · kiểm tra trước khi
                  công bố
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {state.data.drafts.length ? (
                  state.data.drafts.map((event) => (
                    <Link
                      key={event.id}
                      to={`/admin/events/${encodeURIComponent(event.id)}`}
                      className="flex min-h-16 items-center justify-between gap-4 rounded-xl border p-4 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <div className="min-w-0">
                        <p className="break-words font-medium">{event.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {event.location}
                        </p>
                      </div>
                      <RiArrowRightLine
                        aria-hidden="true"
                        className="size-5 shrink-0 text-muted-foreground"
                      />
                    </Link>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Không có bản nháp cần chuẩn bị.
                  </p>
                )}
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<Link to="/admin/staff" />}
                >
                  Quản lý và tạo tài khoản Staff
                </Button>
              </CardContent>
            </Card>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">
              Dữ liệu lúc {formatEventTime(state.data.generatedAt)} ·{" "}
              {formatEventDate(state.data.generatedAt)}
            </p>
          </div>
        </>
      )}
    </>
  );
}
