import { Link } from "react-router";
import {
  RiCalendarEventLine,
  RiErrorWarningLine,
  RiRefreshLine,
} from "@remixicon/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

export function EventLoading({
  detail = false,
  list = false,
}: {
  detail?: boolean;
  list?: boolean;
}) {
  return (
    <div
      role="status"
      aria-label="Đang tải sự kiện"
      className="flex flex-col gap-6"
    >
      <span className="sr-only">Đang tải sự kiện…</span>
      <div
        aria-hidden="true"
        className={
          detail
            ? "grid items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-12"
            : list
              ? "flex flex-col gap-4"
              : "grid gap-4 md:grid-cols-2 lg:grid-cols-3"
        }
      >
        {detail ? (
          <>
            <Skeleton className="aspect-[16/10] w-full rounded-2xl" />
            <div className="grid gap-6">
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-14 w-4/5" />
              <Skeleton className="h-12 w-3/4" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          </>
        ) : (
          [1, 2, 3].map((key) => (
            <div
              key={key}
              className={
                list
                  ? "flex gap-4 rounded-xl border p-4 sm:gap-6 sm:p-5"
                  : "overflow-hidden rounded-xl border bg-card"
              }
            >
              <Skeleton
                className={
                  list
                    ? "aspect-square w-20 shrink-0 rounded-lg sm:w-28"
                    : "aspect-video w-full rounded-none"
                }
              />
              <div
                className={
                  list ? "grid flex-1 content-start gap-4" : "grid gap-4 p-6"
                }
              >
                <Skeleton className="h-5 w-20" />
                <Skeleton className="h-7 w-4/5" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-2/3" />
                {!list ? <Skeleton className="mt-4 h-10 w-full" /> : null}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function EventError({ retry }: { retry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-5 py-8">
      <Alert variant="destructive">
        <RiErrorWarningLine aria-hidden="true" />
        <AlertTitle>Không thể tải sự kiện</AlertTitle>
        <AlertDescription>
          Vui lòng kiểm tra kết nối mạng và thử lại sau.
        </AlertDescription>
      </Alert>
      <Button variant="outline" onClick={retry}>
        <RiRefreshLine aria-hidden="true" data-icon="inline-start" />
        Thử lại
      </Button>
    </div>
  );
}

export function EventEmpty({
  title,
  description,
  href,
  action,
  onAction,
}: {
  title: string;
  description: string;
  href?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <Empty className="min-h-80 border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <RiCalendarEventLine aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>
          <h2>{title}</h2>
        </EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {onAction ? (
        <EmptyContent>
          <Button variant="outline" onClick={onAction}>
            {action}
          </Button>
        </EmptyContent>
      ) : href ? (
        <EmptyContent>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link to={href} />}
          >
            {action ?? "Về danh sách sự kiện"}
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  );
}
