import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { render } from "./render";
import { afterEach, expect, it, vi } from "vitest";
import { DashboardPage } from "../../src/react-app/features/admin/dashboard-page";
import { EventAssignments } from "../../src/react-app/features/admin/events/event-assignments";
import { StaffScanner } from "../../src/react-app/features/checkin/staff-scanner";
import { AdminMutationAccess } from "../../src/react-app/features/admin/mutation-access";
import { TicketPage } from "../../src/react-app/features/tickets/ticket-page";
import { AdminEventForm } from "../../src/react-app/features/admin/events/event-form";
import { useAdminRequest } from "../../src/react-app/features/admin/use-admin-request";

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

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function RefreshRegion({
  load,
}: {
  load: (signal: AbortSignal) => Promise<string>;
}) {
  const { state, retry, isRefreshing } = useAdminRequest<string>(load);
  return (
    <>
      <button type="button" onClick={retry} disabled={isRefreshing}>
        Làm mới vùng
      </button>
      <p>{state.status === "success" ? state.data : "Đang tải vùng"}</p>
    </>
  );
}

it("keeps loaded content visible while refreshing and only marks the affected request busy", async () => {
  let finish: (data: string) => void = () => {};
  const load = vi
    .fn()
    .mockResolvedValueOnce("Dữ liệu hiện tại")
    .mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          finish = resolve;
        }),
    );
  render(<RefreshRegion load={load} />);
  await screen.findByText("Dữ liệu hiện tại");
  fireEvent.click(screen.getByRole("button", { name: "Làm mới vùng" }));
  expect(screen.getByText("Dữ liệu hiện tại")).toBeTruthy();
  expect(screen.queryByText("Đang tải vùng")).toBeNull();
  finish("Dữ liệu mới");
  await screen.findByText("Dữ liệu mới");
});

it("confirms ticket cancellation and reloads the authoritative state before hiding the QR", async () => {
  const token = "tkn_0cf811e1-e435-4c92-8d00-57a936509af2";
  let cancelled = false;
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (_path, init) => {
      if (init?.method === "POST") {
        cancelled = true;
        return new Response(null, { status: 204 });
      }
      return Response.json({
        id: "reg_a",
        ticketCode: "EVT-A",
        attendeeName: "Visitor",
        attendeeEmail: "visitor@example.test",
        status: cancelled ? "cancelled" : "confirmed",
        checkedInAt: null,
        createdAt: 1,
        qrToken: token,
        event: {
          id: "evt_a",
          title: "Hội thảo",
          slug: "hoi-thao",
          location: "Hall A",
          startTime: 1800000000000,
          endTime: 1800003600000,
          status: "published",
        },
      });
    });
  render(<TicketPage ticketCode="EVT-A" token={token} />);
  fireEvent.click(await screen.findByRole("button", { name: "Hủy đăng ký" }));
  expect(cancelled).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận hủy vé" }));
  expect((await screen.findAllByText("Vé đã hủy")).length).toBeGreaterThan(0);
  expect(screen.queryByRole("button", { name: /Tải.*PNG/ })).toBeNull();
  expect(
    fetch.mock.calls.filter(([, init]) => init?.method === "POST"),
  ).toHaveLength(1);
});

it("requires the saved event name before an irreversible status change", async () => {
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json({}));
  render(
    <AdminMutationAccess.Provider value={() => true}>
      <AdminEventForm
        event={{
          id: "evt_a",
          title: "Hội thảo",
          slug: "hoi-thao",
          description: null,
          location: "Hall",
          startTime: 1800000000000,
          endTime: 1800003600000,
          maxCapacity: 20,
          currentRegistrations: 0,
          status: "published",
          createdBy: null,
          createdAt: 1,
          updatedAt: 1,
        }}
      />
    </AdminMutationAccess.Provider>,
  );
  fireEvent.change(screen.getByLabelText("Trạng thái"), {
    target: { value: "cancelled" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Nhập tên sự kiện để xác nhận"), {
    target: { value: "Hội thảo" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
});

it("renders authoritative totals and links to the events that need preparation", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({
      summary: {
        totalEvents: 17,
        totalRegistrations: 120,
        totalCheckedIn: 83,
        totalStaff: 4,
      },
      statusCounts: { draft: 2, published: 10, cancelled: 3, completed: 2 },
      drafts: [
        {
          id: "evt_draft",
          title: "Chuẩn bị hội thảo",
          slug: "draft",
          status: "draft",
          location: "Hall A",
          startTime: 1800000000000,
          endTime: 1800003600000,
          maxCapacity: 10,
          currentRegistrations: 0,
        },
      ],
      upcoming: [],
      dailyActivity: Array.from({ length: 14 }, (_, index) => ({
        day: 1800000000000 - (13 - index) * 86400000,
        registrations: index === 13 ? 5 : 0,
        checkins: 0,
      })),
      generatedAt: 1800000000000,
    }),
  );
  render(<DashboardPage />);
  expect(await screen.findByText("120")).toBeTruthy();
  expect(screen.getByText("83")).toBeTruthy();
  expect(
    await screen.findByRole(
      "heading",
      { name: "Hoạt động 14 ngày" },
      { timeout: 5000 },
    ),
  ).toBeTruthy();
  expect(
    screen.getByRole("heading", { name: "Trạng thái sự kiện" }),
  ).toBeTruthy();
  expect(screen.getByText("Xem dữ liệu theo ngày")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: /Chuẩn bị hội thảo/ })
      .getAttribute("href"),
  ).toBe("/admin/events/evt_draft");
});

it("removes one assigned Staff while retaining another and permits adding back", async () => {
  const people = [
    { id: "staff_a", name: "Staff A", email: "a@example.test", assignedAt: 1 },
    { id: "staff_b", name: "Staff B", email: "b@example.test", assignedAt: 1 },
  ];
  let assigned = [...people];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (path, init) => {
    if (String(path) === "/api/admin/staff")
      return Response.json(
        people.map((p) => ({
          ...p,
          role: "staff",
          createdAt: new Date().toISOString(),
        })),
      );
    if (init?.method === "DELETE") {
      assigned = assigned.filter((p) => p.id !== "staff_a");
      return new Response(null, { status: 204 });
    }
    if (init?.method === "POST") {
      assigned = [...people];
      return Response.json(
        { eventId: "evt_a", staffId: "staff_a" },
        { status: 201 },
      );
    }
    return Response.json(assigned);
  });
  render(
    <AdminMutationAccess.Provider value={() => true}>
      <EventAssignments id="evt_a" />
    </AdminMutationAccess.Provider>,
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Gỡ phân công Staff A" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận gỡ" }));
  expect(
    await screen.findByRole("button", { name: "Gỡ phân công Staff B" }),
  ).toBeTruthy();
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Gỡ phân công Staff A" }),
    ).toBeNull(),
  );
  fireEvent.change(screen.getByLabelText("Chọn Staff"), {
    target: { value: "staff_a" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Thêm phân công" }));
  expect(
    await screen.findByRole("button", { name: "Gỡ phân công Staff A" }),
  ).toBeTruthy();
});

it("uses the selected event without an ID field and reports a lost response as unknown", async () => {
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
  render(
    <StaffScanner eventId="evt_a" onExpired={() => {}} canScan={() => true} />,
  );
  expect(screen.queryByLabelText("Mã sự kiện")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Nhập mã thủ công" }));
  fireEvent.change(screen.getByLabelText("Nhập mã QR thủ công"), {
    target: { value: "tkn_0cf811e1-e435-4c92-8d00-57a936509af2" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Xác thực mã nhập" }));
  expect(await screen.findByText("Chưa xác định kết quả")).toBeTruthy();
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
});
