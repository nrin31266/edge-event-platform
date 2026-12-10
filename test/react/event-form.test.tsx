import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { render } from "./render";
import { AdminEventForm } from "../../src/react-app/features/admin/events/event-form";
import { AdminMutationAccess } from "../../src/react-app/features/admin/mutation-access";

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
  id: "evt_preview",
  title: "Ngày hội công nghệ",
  slug: "ngay-hoi-cong-nghe",
  description: "Gặp gỡ và chia sẻ.",
  imageUrl: null,
  location: "Hội trường A",
  startTime: Date.UTC(2026, 10, 21, 2, 30, 12, 345),
  endTime: Date.UTC(2026, 10, 21, 4),
  maxCapacity: 30,
  currentRegistrations: 0,
  status: "draft" as const,
  createdBy: null,
  createdAt: 1,
  updatedAt: 1,
};
beforeEach(() => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(event));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function open(existing = false, allowed = () => true) {
  return render(
    <AdminMutationAccess.Provider value={allowed}>
      <AdminEventForm event={existing ? event : undefined} />
    </AdminMutationAccess.Provider>,
  );
}
function change(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function fill() {
  change(/Tên sự kiện/, event.title);
  change(/Địa điểm/, event.location);
  change("Mô tả", event.description);
  change(/Bắt đầu/, "2026-11-21T09:30");
  change(/Kết thúc/, "2026-11-21T11:00");
}
function preview() {
  fireEvent.click(screen.getByRole("button", { name: "Xem trước sự kiện" }));
}
function confirm() {
  fireEvent.click(
    screen.getByRole("button", { name: "Xác nhận tạo bản nháp" }),
  );
}

it("validates before preview, with no request or large cover in the form", () => {
  open();
  expect(screen.queryByText("EDGE / EVENT")).toBeNull();
  preview();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(
    screen.getByLabelText(/Tên sự kiện/).getAttribute("aria-invalid"),
  ).toBe("true");
  expect(globalThis.fetch).not.toHaveBeenCalled();
});
it("previews the entered date and information, then creates only after confirmation", async () => {
  open();
  fill();
  preview();
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("21")).toBeTruthy();
  expect(within(dialog).getByText("11/2026")).toBeTruthy();
  expect(within(dialog).getByText(event.title)).toBeTruthy();
  expect(within(dialog).getByText(event.location)).toBeTruthy();
  expect(within(dialog).getByText(event.description)).toBeTruthy();
  expect(within(dialog).getByText(/09:30.*11:00/)).toBeTruthy();
  expect(globalThis.fetch).not.toHaveBeenCalled();
  await act(async () => {
    confirm();
  });
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Đang mở sự kiện…")).toBeTruthy();
  const [, options] = vi.mocked(globalThis.fetch).mock.calls[0];
  expect(JSON.parse(String(options?.body))).toMatchObject({
    title: event.title,
    startTime: Date.UTC(2026, 10, 21, 2, 30),
    endTime: Date.UTC(2026, 10, 21, 4),
  });
});
it("publishes immediately only after preview confirmation when selected", async () => {
  vi.spyOn(Date, "now").mockReturnValue(event.startTime - 60_000);
  vi.mocked(globalThis.fetch).mockResolvedValue(
    Response.json({ ...event, status: "published" }),
  );
  open();
  fill();
  change("Khi tạo sự kiện", "published");
  preview();
  const dialog = screen.getByRole("dialog");
  expect(
    within(dialog).getByRole("heading", { name: "Về sự kiện" }),
  ).toBeTruthy();
  expect(
    within(dialog)
      .getByRole("button", { name: "Đăng ký ngay" })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(globalThis.fetch).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận công bố" }));
  });
  const [, options] = vi.mocked(globalThis.fetch).mock.calls[0];
  expect(JSON.parse(String(options?.body))).toMatchObject({
    status: "published",
  });
  expect(screen.getByText("Đang mở sự kiện…")).toBeTruthy();
});
it("returns to editing without saving, then previews the updated date", () => {
  open();
  fill();
  preview();
  fireEvent.click(screen.getByRole("button", { name: "Tiếp tục chỉnh sửa" }));
  change(/Bắt đầu/, "2026-11-20T09:30");
  preview();
  expect(within(screen.getByRole("dialog")).getByText("20")).toBeTruthy();
  expect(globalThis.fetch).not.toHaveBeenCalled();
});
it("converts midnight and noon AM/PM to Vietnam timestamps without seconds inputs", async () => {
  open();
  fill();
  change(/Bắt đầu/, "2026-11-21T00:00");
  change(/Kết thúc/, "2026-11-21T12:00");
  const pickers = document.querySelectorAll<HTMLInputElement>(
    'input[type="datetime-local"]',
  );
  expect(pickers).toHaveLength(2);
  for (const picker of pickers) expect(picker.step).toBe("60");
  preview();
  await act(async () => {
    confirm();
  });
  const [, options] = vi.mocked(globalThis.fetch).mock.calls[0];
  expect(JSON.parse(String(options?.body))).toMatchObject({
    startTime: Date.UTC(2026, 10, 20, 17),
    endTime: Date.UTC(2026, 10, 21, 5),
  });
});
it("rejects an end before the start and an unsafe image before opening preview", () => {
  open();
  fill();
  change(/Kết thúc/, "2026-11-20T11:00");
  change(/Ảnh bìa/, "http://example.test/cover.jpg");
  preview();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByLabelText(/Kết thúc/).getAttribute("aria-invalid")).toBe(
    "true",
  );
  expect(screen.getByLabelText(/Ảnh bìa/).getAttribute("aria-invalid")).toBe(
    "true",
  );
  expect(globalThis.fetch).not.toHaveBeenCalled();
});
it("retains values after a failed save and requires another confirmation to retry", async () => {
  vi.mocked(globalThis.fetch).mockResolvedValueOnce(
    Response.json({}, { status: 500 }),
  );
  open();
  fill();
  preview();
  await act(async () => {
    confirm();
  });
  expect(screen.getByText("Chưa thể lưu sự kiện")).toBeTruthy();
  expect(screen.getByLabelText<HTMLInputElement>(/Tên sự kiện/).value).toBe(
    event.title,
  );
  preview();
  expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  await act(async () => {
    confirm();
    confirm();
  });
  expect(globalThis.fetch).toHaveBeenCalledTimes(2);
});
it("preserves existing sub-minute timestamps on unrelated edits", async () => {
  open(true);
  change(/Tên sự kiện/, "Tên mới cho sự kiện");
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Lưu thay đổi" }));
  });
  const [, options] = vi.mocked(globalThis.fetch).mock.calls[0];
  expect(JSON.parse(String(options?.body))).toEqual({
    title: "Tên mới cho sự kiện",
  });
});
