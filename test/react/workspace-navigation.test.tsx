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

it("shows saved event data in detail and when reopening edit through client navigation", async () => {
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
  fireEvent.click(await screen.findByRole("button", { name: "Xem sự kiện" }));
  await screen.findByRole("heading", { name: "Updated event" });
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
  fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
  await waitFor(() =>
    expect(new URLSearchParams(window.location.search).get("status")).toBe(
      "all",
    ),
  );
  await waitFor(() =>
    expect(
      fetch.mock.calls.some(([path]) =>
        String(path).endsWith("/registrations?page=1&limit=20"),
      ),
    ).toBe(true),
  );
  await act(() => router.navigate(-2));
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
