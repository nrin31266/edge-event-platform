import { Link } from "react-router";
import { loginHref } from "../login-navigation";
import { useEffect, type ReactNode } from "react";
import { RiArrowLeftLine, RiArrowRightLine } from "@remixicon/react";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  statusLabels,
  type EventStatus,
  type PageInfo,
  type AdminEventApiError,
} from "./api";

export function AdminHeading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-5">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="break-words text-2xl font-semibold tracking-tight">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
export function EventBadge({ status }: { status: EventStatus }) {
  return (
    <Badge
      variant={
        status === "published"
          ? "default"
          : status === "cancelled"
            ? "destructive"
            : status === "draft"
              ? "secondary"
              : "outline"
      }
    >
      {statusLabels[status]}
    </Badge>
  );
}
export function AdminLoading({
  layout = "table",
}: {
  layout?: "table" | "dashboard" | "detail" | "cards";
}) {
  return (
    <div
      className="flex min-h-72 flex-col gap-6"
      role="status"
      aria-label="Đang tải dữ liệu"
    >
      <span className="sr-only">Đang tải dữ liệu…</span>
      {layout === "dashboard" ? (
        <div
          aria-hidden="true"
          className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4"
        >
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="grid gap-5 rounded-xl border p-5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-9 w-16" />
            </div>
          ))}
        </div>
      ) : null}
      {layout === "detail" ? (
        <div
          aria-hidden="true"
          className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
        >
          <div className="grid gap-6 rounded-xl border p-6">
            <Skeleton className="aspect-[16/9] w-full" />
            <Skeleton className="h-7 w-4/5" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
          <div className="grid content-start gap-5 rounded-xl border p-6">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      ) : layout === "cards" ? (
        <div aria-hidden="true" className="grid gap-5 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="grid gap-5 rounded-xl border p-6">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-11 w-full" />
            </div>
          ))}
        </div>
      ) : (
        <div aria-hidden="true" className="overflow-hidden rounded-xl border">
          <div className="border-b bg-muted/30 p-5">
            <Skeleton className="h-5 w-40" />
          </div>
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="flex items-center gap-6 border-b p-5 last:border-b-0"
            >
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="ml-auto h-4 w-1/5" />
              <Skeleton className="h-4 w-16" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
export function AdminEmpty({
  title = "Chưa có sự kiện",
  description = "Tạo bản nháp đầu tiên để bắt đầu lên kế hoạch.",
  children,
}: {
  title?: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <Empty className="min-h-64 border">
      <EmptyHeader>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {children ? <EmptyContent>{children}</EmptyContent> : null}
    </Empty>
  );
}
export function AdminRequestError({
  error,
  retry,
}: {
  error: AdminEventApiError;
  retry?: () => void;
}) {
  useEffect(() => {
    if (error.status === 401)
      window.location.replace(
        loginHref(window.location.pathname + window.location.search),
      );
  }, [error.status]);
  const message =
    error.status === 401
      ? "Phiên đăng nhập đã hết hạn. Đang chuyển về trang đăng nhập…"
      : error.status === 403
        ? "Tài khoản hiện tại không có quyền thực hiện thao tác này. Bạn có thể đăng xuất và dùng tài khoản Admin."
        : error.status === 404
          ? "Sự kiện không tồn tại hoặc đã không còn khả dụng. Hãy quay lại danh sách."
          : error.message;
  return (
    <div className="flex flex-col items-start gap-4">
      <Alert variant="destructive">
        <AlertTitle>
          {error.status === 403
            ? "Không đủ quyền truy cập"
            : "Chưa thể hoàn tất"}
        </AlertTitle>
        <AlertDescription>{message}</AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-3">
        {retry &&
        error.status !== 401 &&
        error.status !== 403 &&
        error.status !== 404 ? (
          <Button onClick={retry}>Thử lại</Button>
        ) : null}
        <Button
          variant="outline"
          nativeButton={false}
          render={
            <Link
              to={
                error.status === 401
                  ? loginHref(window.location.pathname + window.location.search)
                  : "/admin/events"
              }
            />
          }
        >
          {error.status === 401 ? "Đăng nhập lại" : "Về danh sách sự kiện"}
        </Button>
      </div>
    </div>
  );
}
export function AdminPagination({
  pagination,
  href,
}: {
  pagination: PageInfo;
  href: string;
}) {
  if (pagination.page > pagination.totalPages)
    return (
      <Button
        variant="outline"
        nativeButton={false}
        render={<Link to={href} />}
      >
        Về trang đầu
      </Button>
    );
  if (pagination.totalPages <= 1) return null;
  const link = (page: number) =>
    `${href}${href.includes("?") ? "&" : "?"}page=${page}`;
  return (
    <nav
      aria-label="Phân trang"
      className="flex flex-wrap items-center justify-between gap-3 border-t pt-5"
    >
      {pagination.page > 1 ? (
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to={link(pagination.page - 1)} />}
        >
          <RiArrowLeftLine aria-hidden="true" data-icon="inline-start" />
          Trước
        </Button>
      ) : (
        <Button variant="outline" disabled>
          Trước
        </Button>
      )}
      <span
        className="text-sm tabular-nums text-muted-foreground"
        aria-current="page"
      >
        Trang {pagination.page} / {pagination.totalPages}
      </span>
      {pagination.page < pagination.totalPages ? (
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to={link(pagination.page + 1)} />}
        >
          Sau
          <RiArrowRightLine aria-hidden="true" data-icon="inline-end" />
        </Button>
      ) : (
        <Button variant="outline" disabled>
          Sau
        </Button>
      )}
    </nav>
  );
}
