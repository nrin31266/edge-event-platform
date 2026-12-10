import { useCallback, useState } from "react";
import { RiTeamLine } from "@remixicon/react";
import { RefreshButton } from "@/components/refresh-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AdminApiError } from "../api";
import {
  AdminEmpty,
  AdminHeading,
  AdminLoading,
  AdminRequestError,
} from "../admin-ui";
import { useAdminRequest } from "../use-admin-request";
import { adminStaffApi, type StaffAccount } from "./api";
import { StaffForm } from "./staff-form";

const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  dateStyle: "medium",
  timeStyle: "short",
});
function StaffList({ accounts }: { accounts: StaffAccount[] }) {
  if (!accounts.length)
    return (
      <AdminEmpty
        title="Chưa có nhân viên"
        description="Tạo tài khoản Staff đầu tiên bằng form bên cạnh để chuẩn bị cho công tác soát vé."
      />
    );
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableCaption>
            Danh sách {accounts.length} tài khoản Staff. Thời gian theo giờ Việt
            Nam (UTC+7).
          </TableCaption>
          <TableHeader className="bg-muted/70">
            <TableRow>
              <TableHead>Nhân viên</TableHead>
              <TableHead>Vai trò</TableHead>
              <TableHead>Ngày tạo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.map((staff) => (
              <TableRow key={staff.id}>
                <TableCell className="max-w-80 whitespace-normal">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar>
                      <AvatarFallback>
                        {staff.name.slice(0, 2).toLocaleUpperCase("vi-VN")}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="break-words font-medium">{staff.name}</p>
                      <p className="mt-1 break-all text-muted-foreground">
                        {staff.email}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">Staff</Badge>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <time dateTime={staff.createdAt}>
                    {dateFormat.format(new Date(staff.createdAt))}
                  </time>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul
        className="flex flex-col divide-y md:hidden"
        aria-label="Danh sách nhân viên"
      >
        {accounts.map((staff) => (
          <li
            key={staff.id}
            className="flex min-w-0 flex-col gap-3 py-4 first:pt-0"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-words font-medium">{staff.name}</p>
              <Badge variant="secondary">Staff</Badge>
            </div>
            <p className="break-all text-sm text-muted-foreground">
              {staff.email}
            </p>
            <p className="text-xs text-muted-foreground">
              Ngày tạo:{" "}
              <time dateTime={staff.createdAt}>
                {dateFormat.format(new Date(staff.createdAt))}
              </time>{" "}
              (UTC+7)
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
export function StaffManagementPage() {
  const load = useCallback(
    (signal: AbortSignal) => adminStaffApi.list(signal),
    [],
  );
  const { state, retry, isRefreshing } = useAdminRequest(load);
  const [denied, setDenied] = useState<AdminApiError | null>(null);
  const accessError =
    denied ??
    (state.status === "error" &&
    (state.error.status === 401 || state.error.status === 403)
      ? state.error
      : null);
  if (accessError) return <AdminRequestError error={accessError} />;
  return (
    <>
      <AdminHeading title="Nhân sự" icon={RiTeamLine}>
        <RefreshButton
          onClick={retry}
          busy={state.status === "loading" || isRefreshing}
        />
      </AdminHeading>
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RiTeamLine aria-hidden="true" className="size-5 text-primary" />
              <h2>Danh sách Staff</h2>
            </CardTitle>
            <CardDescription>
              {state.status === "success"
                ? `${state.data.length} tài khoản nhân viên`
                : "Danh sách tài khoản được cấp quyền soát vé."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {state.status === "loading" ? (
              <AdminLoading />
            ) : state.status === "error" ? (
              <AdminRequestError error={state.error} retry={retry} />
            ) : (
              <StaffList accounts={state.data} />
            )}
          </CardContent>
        </Card>
        <StaffForm
          enabled={state.status === "success"}
          onCreated={retry}
          onDenied={setDenied}
        />
      </div>
    </>
  );
}
