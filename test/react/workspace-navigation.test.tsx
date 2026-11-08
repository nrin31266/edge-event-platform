import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createBrowserRouter, RouterProvider, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { EventManagement } from "../../src/react-app/features/admin/events/event-management";
import { AdminMutationAccess } from "../../src/react-app/features/admin/mutation-access";
import { EventListPage } from "../../src/react-app/features/events/event-list-page";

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
  id: "evt_a",
  title: "Original event",
  slug: "original-event",
  description: null,
  imageUrl: null,
  location: "Hall A",
  startTime: 1800000000000,
  endTime: 1800003600000,
  maxCapacity: 20,
  currentRegistrations: 0,
  remainingSpots: 20,
  isFull: false,
  status: "draft",
  createdBy: null,
  createdAt: 1,
  updatedAt: 1,
};
const pagination = { page: 1, limit: 10, total: 0, totalPages: 1 };
let router: ReturnType<typeof createBrowserRouter>;

function Workspace({ admin }: { admin: boolean }) {
  useLocation();
  return (
    <AdminMutationAccess.Provider value={() => true}>
      {admin ? <EventManagement /> : <EventListPage page={1} />}
    </AdminMutationAccess.Provider>
  );
}

function open(path: string, admin = true) {
  window.history.replaceState(null, "", path);
  router = createBrowserRouter([
    { path: "*", element: <Workspace admin={admin} /> },
  ]);
  render(<RouterProvider router={router} />);
}

afterEach(() => {
  cleanup();
  router?.dispose();
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

it("opens updated event details immediately after saving edits", async () => {
  let saved = { ...event };
  vi.spyOn(globalThis, "fetch").mockImplementation(async (_path, init) => {
    if (init?.method === "PATCH")
      saved = { ...saved, ...JSON.parse(String(init.body)), updatedAt: 2 };
    return Response.json(saved);
  });
  open("/admin/events/evt_a");
  await screen.findByRole("heading", { name: "Original event" });
  fireEvent.click(screen.getByRole("button", { name: "Chỉnh sửa" }));
  fireEvent.change(await screen.findByLabelText(/Tên sự kiện/), {
    target: { value: "Updated event" },
  });
  fireEvent.change(screen.getByLabelText(/Sức chứa/), {
    target: { value: "30" },
  });
  fireEvent.change(screen.getByLabelText("Trạng thái"), {
    target: { value: "published" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
  await screen.findByRole("heading", { name: "Updated event" });
  expect(window.location.pathname).toBe("/admin/events/evt_a");
  expect(screen.queryByRole("button", { name: "Xem sự kiện" })).toBeNull();
  expect(screen.getByText("30 người")).toBeTruthy();
  expect(screen.getByText("Đã công bố")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Chỉnh sửa" }));
  expect(
    (await screen.findByLabelText<HTMLInputElement>(/Tên sự kiện/)).value,
  ).toBe("Updated event");
  expect(screen.getByLabelText<HTMLInputElement>(/Sức chứa/).value).toBe("30");
  expect(screen.getByLabelText<HTMLSelectElement>("Trạng thái").value).toBe(
    "published",
  );
});

it("keeps registration controls aligned with cleared filters and Back/Forward", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (path) =>
      Response.json(
        String(path).includes("/registrations?")
          ? { registrations: [], pagination }
          : event,
      ),
    );
  open("/admin/events/evt_a/registrations?q=Alice&status=confirmed");
  await screen.findByText("Chưa có người đăng ký");
  fireEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
  await waitFor(() => expect(window.location.search).toBe(""));
  await waitFor(() =>
    expect(
      screen.getByLabelText<HTMLSelectElement>("Trạng thái vé").value,
    ).toBe("all"),
  );
  expect(
    screen.getByLabelText<HTMLInputElement>("Tìm người tham dự").value,
  ).toBe("");
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(([path]) =>
        String(path).endsWith("/registrations?page=1&limit=20"),
      ),
    ).toBe(true),
  );
  await act(() => router.navigate(-1));
  await waitFor(() =>
    expect(
      screen.getByLabelText<HTMLSelectElement>("Trạng thái vé").value,
    ).toBe("confirmed"),
  );
  expect(
    screen.getByLabelText<HTMLInputElement>("Tìm người tham dự").value,
  ).toBe("Alice");
  await act(() => router.navigate(1));
  await waitFor(() =>
    expect(
      screen.getByLabelText<HTMLSelectElement>("Trạng thái vé").value,
    ).toBe("all"),
  );
});

it("reloads an empty public catalog and displays a newly published event", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ events: [], pagination }))
    .mockResolvedValueOnce(
      Response.json({
        events: [event],
        pagination: { ...pagination, total: 1 },
      }),
    );
  open("/events", false);
  fireEvent.click(await screen.findByText("Tải lại danh sách"));
  await screen.findByRole("heading", { name: "Original event" });
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("applies event filters immediately and debounces search without losing focus", async () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json({
      events: [event],
      pagination: { ...pagination, total: 1 },
    }),
  );
  open("/admin/events");
  await screen.findAllByRole("link", { name: "Original event" });
  expect(screen.queryByRole("button", { name: "Áp dụng" })).toBeNull();
  expect(screen.queryByRole("option", { name: "Đã xoá" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Trạng thái"), {
    target: { value: "published" },
  });
  await waitFor(() =>
    expect(new URLSearchParams(window.location.search).get("status")).toBe(
      "published",
    ),
  );
  const input = screen.getByLabelText<HTMLInputElement>("Tìm sự kiện");
  input.focus();
  for (const value of ["C", "Cl", "Cloud"])
    fireEvent.change(input, { target: { value } });
  await waitFor(() =>
    expect(new URLSearchParams(window.location.search).get("q")).toBe("Cloud"),
  );
  expect(document.activeElement).toBe(input);
  await waitFor(() =>
    expect(
      fetch.mock.calls.filter(([path]) => String(path).includes("q=")),
    ).toHaveLength(1),
  );
  fireEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
  await waitFor(() => expect(window.location.search).toBe(""));
  expect(input.value).toBe("");
});

it("keeps the same event heading and navigation while only a tab is loading", async () => {
  let complete!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    complete = resolve;
  });
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (path) =>
      String(path).includes("/registrations?") ? pending : Response.json(event),
    );
  open("/admin/events/evt_a");
  const heading = await screen.findByRole("heading", { name: event.title });
  const nav = screen.getByRole("navigation", { name: "Không gian sự kiện" });
  fireEvent.click(screen.getByRole("link", { name: "Người đăng ký" }));
  await screen.findByText("Đang tải dữ liệu…");
  expect(screen.getByRole("navigation", { name: "Không gian sự kiện" })).toBe(
    nav,
  );
  expect(screen.getByRole("heading", { name: event.title })).toBe(heading);
  expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe(
    "Người đăng ký",
  );
  await act(async () =>
    complete(Response.json({ registrations: [], pagination })),
  );
  await screen.findByText("Chưa có người đăng ký");
  fireEvent.click(screen.getByRole("link", { name: "Thông tin" }));
  expect(screen.getByRole("navigation", { name: "Không gian sự kiện" })).toBe(
    nav,
  );
  expect(
    fetch.mock.calls.filter(
      ([path]) => String(path) === "/api/admin/events/evt_a",
    ),
  ).toHaveLength(2);
  expect(
    screen.getByRole("link", { name: "Thống kê" }).getAttribute("href"),
  ).toBe("/admin/events/evt_a/analytics");
});

it("refreshes the event on return to detail without replacing its heading or navigation", async () => {
  let saved = { ...event };
  let complete!: (response: Response) => void;
  let refresh = false;
  const pending = new Promise<Response>((resolve) => {
    complete = resolve;
  });
  vi.spyOn(globalThis, "fetch").mockImplementation(async (path, init) => {
    if (init?.method === "PATCH") {
      saved = { ...saved, ...JSON.parse(String(init.body)) };
      return Response.json(saved);
    }
    if (String(path).includes("/registrations?"))
      return Response.json({ registrations: [], pagination });
    return refresh ? pending : Response.json(saved);
  });
  open("/admin/events/evt_a");
  await screen.findByRole("heading", { name: event.title });
  fireEvent.click(screen.getByRole("button", { name: "Chỉnh sửa" }));
  fireEvent.change(await screen.findByLabelText(/Tên sự kiện/), {
    target: { value: "Saved title" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
  const heading = await screen.findByRole("heading", { name: "Saved title" });
  const nav = screen.getByRole("navigation", { name: "Không gian sự kiện" });
  fireEvent.click(screen.getByRole("link", { name: "Người đăng ký" }));
  await screen.findByText("Chưa có người đăng ký");
  refresh = true;
  fireEvent.click(screen.getByRole("link", { name: "Thông tin" }));
  expect(screen.getByRole("heading", { name: "Saved title" })).toBe(heading);
  expect(screen.getByRole("navigation", { name: "Không gian sự kiện" })).toBe(
    nav,
  );
  await act(async () =>
    complete(
      Response.json({
        ...saved,
        title: "Latest title",
        currentRegistrations: 2,
        status: "cancelled",
      }),
    ),
  );
  await screen.findByRole("heading", { name: "Latest title" });
  expect(screen.getByText("Đã hủy")).toBeTruthy();
  expect(
    screen.getByText("Đăng ký hiện tại").parentElement?.textContent,
  ).toContain("2");
});

it("keeps the event shell on a failed background refresh and recovers on retry", async () => {
  let fail = false;
  let count = 0;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (path) => {
    if (String(path).includes("/registrations?"))
      return Response.json({ registrations: [], pagination });
    return fail
      ? Response.json({}, { status: 500 })
      : Response.json({ ...event, currentRegistrations: count });
  });
  open("/admin/events/evt_a");
  const heading = await screen.findByRole("heading", { name: event.title });
  const nav = screen.getByRole("navigation", { name: "Không gian sự kiện" });
  fireEvent.click(screen.getByRole("link", { name: "Người đăng ký" }));
  await screen.findByText("Chưa có người đăng ký");
  fail = true;
  fireEvent.click(screen.getByRole("link", { name: "Thông tin" }));
  await screen.findByText("Chưa thể hoàn tất");
  expect(screen.getByRole("heading", { name: event.title })).toBe(heading);
  expect(screen.getByRole("navigation", { name: "Không gian sự kiện" })).toBe(
    nav,
  );
  fail = false;
  count = 2;
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  await waitFor(() =>
    expect(
      screen.getByText("Đăng ký hiện tại").parentElement?.textContent,
    ).toContain("2"),
  );
});

it("does not let a read started before deletion restore an active event", async () => {
  let refreshing = false;
  let complete!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    complete = resolve;
  });
  vi.spyOn(globalThis, "fetch").mockImplementation(async (path, init) => {
    if (init?.method === "DELETE")
      return Response.json({ ...event, deletedAt: 10 });
    if (String(path).includes("/registrations?"))
      return Response.json({ registrations: [], pagination });
    return refreshing ? pending : Response.json(event);
  });
  open("/admin/events/evt_a");
  await screen.findByRole("heading", { name: event.title });
  fireEvent.click(screen.getByRole("link", { name: "Người đăng ký" }));
  await screen.findByText("Chưa có người đăng ký");
  refreshing = true;
  fireEvent.click(screen.getByRole("link", { name: "Thông tin" }));
  fireEvent.click(screen.getByRole("button", { name: "Xoá sự kiện" }));
  fireEvent.change(screen.getByLabelText("Nhập chính xác tên sự kiện"), {
    target: { value: event.title },
  });
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận xoá" }));
  await screen.findByText(/Sự kiện đã xoá. Đăng ký/);
  await act(async () => complete(Response.json(event)));
  expect(screen.getByText(/Sự kiện đã xoá. Đăng ký/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Chỉnh sửa" })).toBeNull();
});

it("opens the created event directly after preview confirmation", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => Response.json(event));
  open("/admin/events/new");
  for (const [label, value] of [
    [/Tên sự kiện/, event.title],
    [/Địa điểm/, event.location],
    [/Bắt đầu/, "2027-01-10T08:00"],
    [/Kết thúc/, "2027-01-10T10:00"],
  ] as const)
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "Xem trước sự kiện" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Xác nhận tạo bản nháp" }),
  );
  await screen.findByRole("heading", { name: event.title });
  expect(window.location.pathname).toBe("/admin/events/evt_a");
  expect(screen.queryByRole("button", { name: "Xem sự kiện" })).toBeNull();
  expect(
    fetch.mock.calls.filter(([, init]) => init?.method === "POST"),
  ).toHaveLength(1);
});

it("requires the event name before soft deletion and keeps its workspace history", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (_path, init) =>
      Response.json({
        ...event,
        deletedAt: init?.method === "DELETE" ? 10 : null,
      }),
    );
  open("/admin/events/evt_a");
  fireEvent.click(await screen.findByRole("button", { name: "Xoá sự kiện" }));
  const confirm = screen.getByRole("button", { name: "Xác nhận xoá" });
  expect(confirm.hasAttribute("disabled")).toBe(true);
  fireEvent.change(screen.getByLabelText(/Nhập chính xác tên sự kiện/), {
    target: { value: event.title },
  });
  fireEvent.click(confirm);
  await screen.findByText(/Sự kiện đã xoá. Đăng ký/);
  expect(screen.queryByRole("button", { name: "Chỉnh sửa" })).toBeNull();
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(screen.getByRole("link", { name: "Người đăng ký" })).toBeTruthy();
  expect(
    fetch.mock.calls.filter(([, init]) => init?.method === "DELETE"),
  ).toHaveLength(1);
});
