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
import { Spinner } from "@/components/ui/spinner";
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
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-5">
      <div className="flex min-w-0 flex-col gap-3">
        <h1 className="break-words text-3xl font-semibold tracking-tight sm:text-4xl">
          {title}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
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
export function AdminLoading() {
  return (
    <div className="flex flex-col gap-5" role="status">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner aria-hidden="true" />
        Đang tải dữ liệu…
      </div>
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-48 w-full" />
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
    if (error.status === 401) window.location.replace("/admin/login");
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
            <a href={error.status === 401 ? "/admin/login" : "/admin/events"} />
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
      <Button variant="outline" nativeButton={false} render={<a href={href} />}>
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
          render={<a href={link(pagination.page - 1)} />}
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
          render={<a href={link(pagination.page + 1)} />}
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
