import {
  RiCalendarEventLine,
  RiErrorWarningLine,
  RiRefreshLine,
} from "@remixicon/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

export function EventLoading({ detail = false }: { detail?: boolean }) {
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
            ? "grid gap-6 lg:grid-cols-[2fr_1fr]"
            : "grid gap-6 md:grid-cols-2 xl:grid-cols-3"
        }
      >
        {(detail ? [1, 2] : [1, 2, 3]).map((key) => (
          <Card key={key}>
            <CardHeader className="gap-4">
              <Skeleton className="h-20 w-20 motion-reduce:animate-none" />
              <Skeleton className="h-7 w-4/5 motion-reduce:animate-none" />
              <Skeleton className="h-4 w-full motion-reduce:animate-none" />
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <Skeleton className="h-4 w-3/4 motion-reduce:animate-none" />
              <Skeleton className="h-4 w-2/3 motion-reduce:animate-none" />
              <Skeleton className="h-10 w-full motion-reduce:animate-none" />
            </CardContent>
          </Card>
        ))}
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
}: {
  title: string;
  description: string;
  href?: string;
  action?: string;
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
      {href ? (
        <EmptyContent>
          <Button
            variant="outline"
            nativeButton={false}
            render={<a href={href} />}
          >
            {action ?? "Về danh sách sự kiện"}
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  );
}
