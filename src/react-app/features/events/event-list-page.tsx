import { AutoFilterForm } from "@/components/auto-filter-form";
import { Link } from "react-router";
import { useCallback } from "react";
import { RiGridLine, RiListCheck, RiArrowDownLine } from "@remixicon/react";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import { RiSearchLine, RiCloseLine } from "@remixicon/react";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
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
  const params = new URLSearchParams(window.location.search);
  const query = params.get("q") ?? "";
  const time = params.get("time") ?? "all";
  const view = params.get("view") === "list" ? "list" : "grid";
  const viewHref = (next: string) =>
    `/events?${new URLSearchParams({ page: String(page), q: query, time, view: next })}#event-list`;
  const href = (page: number) =>
    `/events?page=${page}&q=${encodeURIComponent(query)}&time=${encodeURIComponent(time)}&view=${view}#event-list`;
  const load = useCallback(
    (signal: AbortSignal) => fetchEvents(page, signal, query, time),
    [page, query, time],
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
            className="rounded-full px-6"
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
        aria-label="Danh sách sự kiện"
        className="flex scroll-mt-6 flex-col gap-6 pb-12"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
          <div className="flex items-baseline gap-3">
            <h2 className="text-2xl font-semibold tracking-tight">Sự kiện</h2>
            {state.status === "success" ? (
              <span role="status" className="text-sm text-muted-foreground">
                {state.data.pagination.total} kết quả
              </span>
            ) : null}
          </div>
          <fieldset className="flex gap-1 rounded-lg border p-1">
            <legend className="sr-only">Kiểu hiển thị</legend>
            <Button
              size="icon"
              variant={view === "grid" ? "secondary" : "ghost"}
              aria-pressed={view === "grid"}
              aria-label="Dạng lưới"
              nativeButton={false}
              render={<Link to={viewHref("grid")} />}
            >
              <RiGridLine aria-hidden="true" />
            </Button>
            <Button
              size="icon"
              variant={view === "list" ? "secondary" : "ghost"}
              aria-pressed={view === "list"}
              aria-label="Dạng danh sách"
              nativeButton={false}
              render={<Link to={viewHref("list")} />}
            >
              <RiListCheck aria-hidden="true" />
            </Button>
          </fieldset>
        </div>
        <AutoFilterForm
          action="/events"
          className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 rounded-xl border bg-card p-4 md:flex md:flex-nowrap"
        >
          <input type="hidden" name="view" value={view} />
          <Field className="col-span-2 min-w-0 md:w-auto md:flex-1">
            <FieldLabel htmlFor="public-search">Tìm sự kiện</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <RiSearchLine aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                id="public-search"
                type="search"
                autoComplete="off"
                name="q"
                defaultValue={query}
                maxLength={100}
                placeholder="Tên sự kiện hoặc địa điểm"
              />
            </InputGroup>
          </Field>
          <Field className="w-auto">
            <FieldLabel htmlFor="public-time">Thời gian</FieldLabel>
            <NativeSelect
              className="w-full md:w-40"
              id="public-time"
              name="time"
              defaultValue={time}
            >
              <NativeSelectOption value="all">Mọi thời gian</NativeSelectOption>
              <NativeSelectOption value="upcoming">
                Sắp diễn ra
              </NativeSelectOption>
              <NativeSelectOption value="ongoing">
                Đang diễn ra
              </NativeSelectOption>
              <NativeSelectOption value="past">Đã qua</NativeSelectOption>
            </NativeSelect>
          </Field>
          {query || time !== "all" ? (
            <Button
              variant="ghost"
              nativeButton={false}
              render={<Link to="/events" />}
            >
              <RiCloseLine aria-hidden="true" data-icon="inline-start" />
              Xóa bộ lọc
            </Button>
          ) : null}
        </AutoFilterForm>
        {state.status === "loading" ? (
          <EventLoading list={view === "list"} />
        ) : state.status === "error" ? (
          <EventError retry={retry} />
        ) : (
          <>
            {state.data.events.length ? (
              <div
                className={
                  view === "list"
                    ? "flex flex-col gap-4"
                    : "grid gap-6 md:grid-cols-2 xl:grid-cols-3"
                }
              >
                {state.data.events.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    page={page}
                    view={view}
                  />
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
                title={
                  query || time !== "all"
                    ? "Không có sự kiện phù hợp"
                    : "Chưa có sự kiện được công bố"
                }
                description="Các sự kiện mới sẽ xuất hiện tại đây. Bạn có thể quay lại sau hoặc tải lại danh sách."
                href={query || time !== "all" ? "/events" : undefined}
                onAction={query || time !== "all" ? undefined : retry}
                action={
                  query || time !== "all" ? "Xóa bộ lọc" : "Tải lại danh sách"
                }
              />
            )}
            {state.data.pagination.totalPages > 1 &&
            page <= state.data.pagination.totalPages ? (
              <Pagination aria-label="Phân trang sự kiện" className="mt-4">
                <PaginationContent className="gap-3 sm:gap-6">
                  <PaginationItem>
                    {page > 1 ? (
                      <PaginationPrevious
                        href={href(page - 1)}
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
                        href={href(page + 1)}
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
