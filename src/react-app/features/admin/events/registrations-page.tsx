import { useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { useAdminRequest } from "./use-admin-request";
import {
  AdminHeading,
  AdminLoading,
  AdminRequestError,
  AdminEmpty,
  AdminPagination,
} from "./event-ui";

const registrationLabels = {
  confirmed: "Đã xác nhận",
  checked_in: "Đã check-in",
  cancelled: "Đã hủy",
};
export function AdminRegistrations({ id, page }: { id: string; page: number }) {
  // The registrations endpoint returns an empty list even for an unknown event;
  // also load the event so a missing ID is correctly presented as 404.
  const load = useCallback(
    async (signal: AbortSignal) => {
      const [event, list] = await Promise.all([
        adminEventsApi.get(id, signal),
        adminEventsApi.registrations(id, page, signal),
      ]);
      return { event, ...list };
    },
    [id, page],
  );
  const { state, retry } = useAdminRequest(load);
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
          render={<a href={adminEventHref(id)} />}
        >
          Quay lại sự kiện
        </Button>
      </AdminHeading>
      {state.status === "loading" ? (
        <AdminLoading />
      ) : state.status === "error" ? (
        <AdminRequestError error={state.error} retry={retry} />
      ) : (
        <>
          <p role="status" className="text-sm text-muted-foreground">
            {state.data.pagination.total.toLocaleString("vi-VN")} đăng ký, bao
            gồm vé đã hủy.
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
            <div className="min-w-0 rounded-2xl border">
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
          )}
          <AdminPagination
            pagination={state.data.pagination}
            href={adminEventHref(id, "registrations")}
          />
        </>
      )}
    </>
  );
}
