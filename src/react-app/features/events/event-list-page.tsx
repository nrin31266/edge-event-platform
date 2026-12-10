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
        className="grid overflow-hidden rounded-xl bg-event-ink text-event-on-ink md:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]"
      >
        <div className="flex flex-col items-start justify-center gap-5 px-6 py-8 md:px-10 lg:px-12 lg:py-12">
          <h1
            id="browse-heading"
            className="max-w-[20ch] text-3xl font-bold leading-[1.08] tracking-tight text-balance sm:text-4xl lg:text-5xl"
          >
            Khám phá sự kiện <span className="block">tại Đà Nẵng</span>
          </h1>
          <p className="max-w-[42ch] leading-relaxed text-event-accent">
            Tìm hoạt động tại VKU và quanh thành phố, đăng ký và lưu vé QR.
          </p>
          <Button
            variant="secondary"
            size="lg"
            nativeButton={false}
            render={<a href="#event-list" />}
          >
            Xem lịch sự kiện
            <RiArrowDownLine aria-hidden="true" data-icon="inline-end" />
          </Button>
        </div>
        <figure className="relative aspect-[2.5] overflow-hidden md:aspect-auto">
          <img
            src="/da-nang-dragon-bridge.webp"
            alt="Cầu Rồng bắc qua sông Hàn về đêm"
            width={1600}
            height={900}
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover"
          />
          <figcaption className="absolute right-3 bottom-3 rounded-md bg-event-ink px-2 py-1 text-xs text-event-on-ink">
            <a href="https://commons.wikimedia.org/wiki/File:Da_Nang_Dragon_Bridge_(II).jpg">
              Supanut Arunoprayote
            </a>
            {" · "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
          </figcaption>
        </figure>
      </section>
      <section
        id="event-list"
        aria-label="Danh sách sự kiện"
        className="flex scroll-mt-6 flex-col gap-6 pb-12"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pt-7">
          <div className="flex items-baseline gap-3">
            <h2 className="text-2xl font-bold tracking-tight">Lịch sự kiện</h2>
            {state.status === "success" ? (
              <span role="status" className="text-sm text-muted-foreground">
                {state.data.pagination.total} kết quả
              </span>
            ) : null}
          </div>
          <fieldset className="flex gap-1 rounded-lg border bg-card p-1">
            <legend className="sr-only">Kiểu hiển thị</legend>
            <Button
              size="icon-lg"
              className="size-11"
              variant={view === "grid" ? "secondary" : "ghost"}
              aria-pressed={view === "grid"}
              aria-label="Dạng lưới"
              nativeButton={false}
              render={<Link to={viewHref("grid")} />}
            >
              <RiGridLine aria-hidden="true" />
            </Button>
            <Button
              size="icon-lg"
              className="size-11"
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
          className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 rounded-lg border bg-card p-4 md:flex md:flex-nowrap"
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
                    : "grid gap-4 md:grid-cols-2 lg:grid-cols-3"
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
