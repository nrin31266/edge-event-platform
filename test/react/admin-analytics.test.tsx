import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { render } from "./render";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { analyticsFixture, emptyAnalyticsFixture } from "../fixtures/analytics";
import { analyticsSchema } from "../../src/react-app/features/admin/analytics/schema";
import { AnalyticsReport } from "../../src/react-app/features/admin/analytics/analytics-report";
import { AnalyticsPage } from "../../src/react-app/features/admin/analytics/analytics-page";

// Late-bind only the transport so each case can exercise the real client and
// schema with controlled HTTP responses; do not mock charts or UI behavior.
vi.mock(
  "../../src/react-app/features/admin/events/api",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../src/react-app/features/admin/events/api")
      >();
    return {
      ...actual,
      adminEventsApi: actual.createAdminEventsApi((...args) =>
        globalThis.fetch(...args),
      ),
    };
  },
);

const event = {
  ...analyticsFixture.event,
  description: null,
  location: "Hall A",
  startTime: Date.UTC(2026, 10, 20, 1),
  endTime: Date.UTC(2026, 10, 20, 5),
  maxCapacity: 10,
  currentRegistrations: 3,
  createdBy: null,
  createdAt: 1,
  updatedAt: 1,
};
const list = {
  events: [event],
  pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
};
beforeEach(() => {
  // Happy DOM has no layout engine. Give the real responsive chart a measured
  // container; responsive visual checks still belong in Chrome.
  const measure = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      return this.classList.contains("recharts-responsive-container")
        ? DOMRect.fromRect({ width: 640, height: 256 })
        : measure.call(this);
    },
  );
});
function open(query = "?eventId=evt_analytics") {
  window.history.replaceState(null, "", `/admin/analytics${query}`);
}
function transport(report: () => Promise<Response>) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (path) => {
    if (String(path).includes("/analytics")) return report();
    if (String(path).includes("?page=")) return Response.json(list);
    if (String(path) === "/api/admin/events/evt_analytics")
      return Response.json(event);
    throw new Error(`Unexpected request: ${String(path)}`);
  });
}
afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

it("renders real percentages, Vietnam times and accessible chart tables", () => {
  render(<AnalyticsReport data={analyticsSchema.parse(analyticsFixture)} />);
  expect(screen.getByText("66,7%")).toBeTruthy();
  expect(screen.getByText("30%")).toBeTruthy();
  fireEvent.click(screen.getByText("Xem dữ liệu check-in dạng bảng"));
  fireEvent.click(screen.getByText("Xem kết quả quét dạng bảng"));
  const tables = screen.getAllByRole("table");
  expect(tables).toHaveLength(2);
  expect(within(tables[0]).getByText("20/11/2026 · 08:15")).toBeTruthy();
  expect(within(tables[0]).getByRole("cell", { name: "2" })).toBeTruthy();
  expect(within(tables[1]).getByText("Vé đã sử dụng")).toBeTruthy();
  expect(
    screen
      .getByLabelText("Biểu đồ lượt check-in theo thời gian")
      .querySelector("svg"),
  ).toBeTruthy();
  expect(
    screen
      .getByLabelText("Biểu đồ phân bổ kết quả quét vé")
      .querySelector("svg"),
  ).toBeTruthy();
});
it("renders zero values and empty series without inventing chart points or invalid numbers", () => {
  const { container } = render(
    <AnalyticsReport data={analyticsSchema.parse(emptyAnalyticsFixture)} />,
  );
  expect(screen.getAllByText("0%")).toHaveLength(2);
  expect(screen.getAllByText("0")).toHaveLength(3);
  expect(
    screen.getByText("Chưa có lượt check-in theo thời gian."),
  ).toBeTruthy();
  expect(screen.getByText("Chưa có lượt quét vé.")).toBeTruthy();
  expect(
    screen.queryByLabelText("Biểu đồ lượt check-in theo thời gian"),
  ).toBeNull();
  expect(container.textContent).not.toMatch(/NaN|Infinity/);
});
it("preserves unknown scan codes as text and supports an empty time-series with scans", () => {
  render(
    <AnalyticsReport
      data={analyticsSchema.parse({
        ...analyticsFixture,
        timeSeries: [],
        scanResults: [{ result: "future_code", count: 1 }],
      })}
    />,
  );
  expect(
    screen.getByText("Chưa có lượt check-in theo thời gian."),
  ).toBeTruthy();
  fireEvent.click(screen.getByText("Xem kết quả quét dạng bảng"));
  expect(
    within(screen.getByRole("table")).getByText("Kết quả khác (future_code)"),
  ).toBeTruthy();
});
it("restores selection from a direct URL, loads and refreshes without overlapping requests", async () => {
  open();
  let complete!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    complete = resolve;
  });
  let calls = 0;
  const fetchSpy = transport(async () =>
    ++calls === 1 ? Response.json(analyticsFixture) : pending,
  );
  render(<AnalyticsPage />);
  expect(screen.getByText("Đang tải dữ liệu…")).toBeTruthy();
  expect(await screen.findByText("66,7%")).toBeTruthy();
  expect((screen.getByLabelText("Sự kiện") as HTMLSelectElement).value).toBe(
    "evt_analytics",
  );
  expect(
    screen.getByRole("link", { name: "Chi tiết sự kiện" }).getAttribute("href"),
  ).toBe("/admin/events/evt_analytics");
  fireEvent.click(screen.getByRole("button", { name: "Làm mới dữ liệu" }));
  expect(screen.queryByText("Đang tải dữ liệu…")).toBeNull();
  expect(screen.getByText("66,7%")).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Làm mới dữ liệu" }),
  ).toHaveProperty("disabled", true);
  await act(async () => complete(Response.json(emptyAnalyticsFixture)));
  expect(await screen.findAllByText("0%")).toHaveLength(2);
  expect(
    fetchSpy.mock.calls.filter(([path]) => String(path).endsWith("/analytics")),
  ).toHaveLength(2);
});
it("offers an accessible GET selector without requesting analytics before selection", async () => {
  open("");
  const fetchSpy = transport(async () => Response.json(analyticsFixture));
  render(<AnalyticsPage />);
  expect(await screen.findByText("Chọn sự kiện để bắt đầu")).toBeTruthy();
  const selector = screen.getByLabelText("Sự kiện");
  const form = selector.closest("form");
  expect(form?.getAttribute("action")).toBe("/admin/analytics");
  expect(form?.getAttribute("method")).toBe("get");
  fireEvent.change(selector, { target: { value: event.id } });
  expect(form && new FormData(form).get("eventId")).toBe(event.id);
  expect(fetchSpy.mock.calls).toHaveLength(1);
});
it("shows empty event list without reporting invented totals", async () => {
  open("");
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({
      events: [],
      pagination: { page: 1, limit: 50, total: 0, totalPages: 1 },
    }),
  );
  render(<AnalyticsPage />);
  expect(await screen.findByText("Chưa có sự kiện để thống kê")).toBeTruthy();
  expect(screen.queryByLabelText("Chỉ số tham dự")).toBeNull();
});
it("retries a network failure and hides report data until recovery", async () => {
  open();
  let fail = true;
  transport(async () => {
    if (fail) throw new TypeError("network unavailable");
    return Response.json(analyticsFixture);
  });
  render(<AnalyticsPage />);
  expect(
    await screen.findByText("Không thể kết nối. Kiểm tra mạng rồi thử lại."),
  ).toBeTruthy();
  expect(screen.queryByLabelText("Chỉ số tham dự")).toBeNull();
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(await screen.findByText("66,7%")).toBeTruthy();
});
it("shows 403 denial without any analytics or retry action", async () => {
  open();
  transport(async () =>
    Response.json(
      { error: { code: "FORBIDDEN", message: "denied" } },
      { status: 403 },
    ),
  );
  render(<AnalyticsPage />);
  expect(await screen.findByText("Không đủ quyền truy cập")).toBeTruthy();
  expect(screen.queryByLabelText("Chỉ số tham dự")).toBeNull();
  expect(screen.queryByRole("button", { name: "Thử lại" })).toBeNull();
});
it("uses the existing login redirect for an expired session (401)", async () => {
  open();
  const redirect = vi
    .spyOn(window.location, "replace")
    .mockImplementation(() => {});
  transport(async () =>
    Response.json(
      { error: { code: "UNAUTHENTICATED", message: "expired" } },
      { status: 401 },
    ),
  );
  render(<AnalyticsPage />);
  await screen.findByText(
    "Phiên đăng nhập đã hết hạn. Đang chuyển về trang đăng nhập…",
  );
  await waitFor(() =>
    expect(redirect).toHaveBeenCalledWith(
      expect.stringMatching(/^\/login(?:\?|$)/),
    ),
  );
  expect(screen.queryByLabelText("Chỉ số tham dự")).toBeNull();
});
it("preserves the selected event across selector pages", async () => {
  open("?eventId=evt_analytics&page=2");
  vi.spyOn(globalThis, "fetch").mockImplementation(async (path) => {
    if (String(path).includes("?page=")) {
      expect(String(path)).toContain("page=2&limit=50");
      return Response.json({
        events: [{ ...event, id: "other", title: "Other event" }],
        pagination: { page: 2, limit: 50, total: 101, totalPages: 3 },
      });
    }
    return Response.json(
      String(path).endsWith("/analytics") ? analyticsFixture : event,
    );
  });
  render(<AnalyticsPage />);
  expect(await screen.findByText("66,7%")).toBeTruthy();
  expect((screen.getByLabelText("Sự kiện") as HTMLSelectElement).value).toBe(
    event.id,
  );
  expect(screen.getByRole("button", { name: "Sau" }).getAttribute("href")).toBe(
    "/admin/analytics?eventId=evt_analytics&page=3",
  );
});
