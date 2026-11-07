import { useCallback } from "react";
import { RiArrowDownLine } from "@remixicon/react";
import { Button } from "@/components/ui/button";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { fetchEvents } from "./api";
import { EventCard } from "./event-card";
import { EventEmpty, EventError, EventLoading } from "./event-feedback";
import { useEventRequest } from "./use-event-request";

export function EventListPage({ page }: { page: number }) {
  const load = useCallback(
    (signal: AbortSignal) => fetchEvents(page, signal),
    [page],
  );
  const { state, retry } = useEventRequest(load);
  return (
    <>
      <section
        aria-labelledby="browse-heading"
        className="relative overflow-hidden rounded-4xl border bg-muted/40 px-6 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-16"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full border-[48px] border-primary/5"
        />
        <div className="relative flex max-w-2xl flex-col items-start gap-6">
          <h1
            id="browse-heading"
            className="text-4xl font-semibold leading-tight tracking-tight text-balance sm:text-5xl lg:text-6xl"
          >
            Gặp gỡ ý tưởng.
            <br />
            Kết nối trải nghiệm.
          </h1>
          <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
            Khám phá sự kiện, tìm cơ hội học hỏi và kết nối. Chọn trải nghiệm
            tiếp theo của bạn cùng Edge Event Platform.
          </p>
          <Button
            size="lg"
            nativeButton={false}
            render={<a href="#event-list" />}
          >
            Khám phá sự kiện
            <RiArrowDownLine aria-hidden="true" data-icon="inline-end" />
          </Button>
        </div>
      </section>
      <section
        id="event-list"
        aria-labelledby="events-heading"
        className="flex scroll-mt-6 flex-col gap-7 py-10 sm:py-14"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-2">
            <h2
              id="events-heading"
              className="text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              Khám phá sự kiện
            </h2>
            <p className="text-sm text-muted-foreground">
              Các sự kiện đã được công bố trên nền tảng.
            </p>
          </div>
          {state.status === "success" ? (
            <p role="status" className="text-sm text-muted-foreground">
              {state.data.pagination.total.toLocaleString("vi-VN")} sự kiện
            </p>
          ) : null}
        </div>
        {state.status === "loading" ? (
          <EventLoading />
        ) : state.status === "error" ? (
          <EventError retry={retry} />
        ) : (
          <>
            {state.data.events.length ? (
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {state.data.events.map((event) => (
                  <EventCard key={event.id} event={event} page={page} />
                ))}
              </div>
            ) : state.data.pagination.total > 0 ? (
              <EventEmpty
                title="Trang này chưa có sự kiện"
                description="Hãy quay lại trang đầu để xem các sự kiện hiện có."
                href="/events"
                action="Về trang đầu"
              />
            ) : (
              <EventEmpty
                title="Chưa có sự kiện được công bố"
                description="Các sự kiện mới sẽ xuất hiện tại đây. Bạn có thể quay lại sau hoặc tải lại danh sách."
                href="/events"
                action="Tải lại danh sách"
              />
            )}
            {state.data.pagination.totalPages > 1 &&
            page <= state.data.pagination.totalPages ? (
              <Pagination aria-label="Phân trang sự kiện" className="mt-4">
                <PaginationContent className="gap-3 sm:gap-6">
                  <PaginationItem>
                    {page > 1 ? (
                      <PaginationPrevious
                        href={`/events?page=${page - 1}#event-list`}
                        text="Trang trước"
                        aria-label="Trang trước"
                      />
                    ) : (
                      <Button variant="ghost" disabled>
                        Trang trước
                      </Button>
                    )}
                  </PaginationItem>
                  <PaginationItem>
                    <span aria-current="page" className="text-sm tabular-nums">
                      {page} / {state.data.pagination.totalPages}
                    </span>
                  </PaginationItem>
                  <PaginationItem>
                    {page < state.data.pagination.totalPages ? (
                      <PaginationNext
                        href={`/events?page=${page + 1}#event-list`}
                        text="Trang sau"
                        aria-label="Trang sau"
                      />
                    ) : (
                      <Button variant="ghost" disabled>
                        Trang sau
                      </Button>
                    )}
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}
