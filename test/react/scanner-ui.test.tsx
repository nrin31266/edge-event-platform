import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CameraScanner } from "../../src/react-app/features/checkin/camera-scanner";
import { StaffScanner } from "../../src/react-app/features/checkin/staff-scanner";
import { TicketQrView } from "../../src/react-app/features/tickets/ticket-qr-view";

const camera = vi.hoisted(() => ({
  ready: () => {},
  scan: (_payload: string) => {},
  fail: (_message: string) => {},
  close: vi.fn(),
}));
vi.mock("../../src/react-app/features/checkin/camera-session", () => ({
  SCAN_REGION_RATIO: 2 / 3,
  openCameraSession: vi.fn((_video, callbacks) => {
    camera.ready = callbacks.onReady;
    camera.scan = callbacks.onScan;
    camera.fail = callbacks.onError;
    return camera.close;
  }),
}));
vi.mock("../../src/react-app/features/tickets/ticket-qr-png", () => ({
  createTicketQrPng: () => "data:image/png;base64,fixture",
}));

beforeEach(() => {
  vi.stubGlobal("isSecureContext", true);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {},
  });
  camera.close.mockClear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const token = "tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca";

it("shows a square preview and starts the scan line only after the camera is ready", () => {
  const { container, unmount } = render(<CameraScanner onScan={() => {}} />);
  const preview = screen.getByLabelText("Camera quét vé");
  expect(preview.parentElement?.classList.contains("scanner-preview")).toBe(
    true,
  );
  expect(container.querySelector(".scanner-line")).toBeNull();
  act(() => camera.ready());
  expect(container.querySelector(".scanner-line")).not.toBeNull();
  expect(screen.getByText("Đưa mã QR vào khung để quét")).toBeTruthy();
  unmount();
  expect(camera.close).toHaveBeenCalledOnce();
});

it("offers retry and manual input after a camera error without a running scan line", () => {
  const retry = vi.fn();
  const manual = vi.fn();
  const { container } = render(
    <CameraScanner onScan={() => {}} onRetry={retry} onManual={manual} />,
  );
  act(() => camera.fail("Trình duyệt chưa cấp quyền camera."));
  expect(container.querySelector(".scanner-line")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Thử lại camera" }));
  fireEvent.click(screen.getByRole("button", { name: "Nhập mã thủ công" }));
  expect(retry).toHaveBeenCalledOnce();
  expect(manual).toHaveBeenCalledOnce();
});

it("closes the camera on detection, validates once, and offers the next ticket after success", async () => {
  let resolve!: (response: Response) => void;
  const pending = new Promise<Response>((complete) => {
    resolve = complete;
  });
  const request = vi.spyOn(globalThis, "fetch").mockReturnValue(pending);
  const { container } = render(
    <StaffScanner
      eventId="evt_demo"
      canScan={() => true}
      onExpired={() => {}}
    />,
  );
  expect(
    screen
      .getByRole("button", { name: "Nhập mã thủ công" })
      .getAttribute("aria-expanded"),
  ).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "Mở camera" }));
  await screen.findByLabelText("Camera quét vé");
  act(() => camera.ready());
  act(() => {
    camera.scan(token);
    camera.scan(token);
  });
  expect(request).toHaveBeenCalledTimes(1);
  expect(screen.getByText("Đang xác thực vé…")).toBeTruthy();
  expect(container.querySelector(".scanner-line")).toBeNull();
  expect(screen.queryByLabelText("Camera quét vé")).toBeNull();
  await act(async () =>
    resolve(
      Response.json({
        ticketCode: "EVT-DEMO",
        attendeeName: "Khách thử nghiệm",
        checkedInAt: 1800000000000,
      }),
    ),
  );
  expect(screen.getByText("Check-in thành công")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Quét vé tiếp theo" }));
  await screen.findByLabelText("Camera quét vé");
});

it("uses square, contained ticket QR imagery without removing its quiet zone", async () => {
  render(<TicketQrView token={token} ticketCode="EVT-DEMO" />);
  const image = await screen.findByAltText("Mã QR check-in cho vé EVT-DEMO");
  expect(image.classList.contains("object-contain")).toBe(true);
  expect(image.classList.contains("aspect-square")).toBe(true);
  expect(image.getAttribute("width")).toBe(image.getAttribute("height"));
  const download = screen.getByRole("button", { name: "Tải QR PNG" });
  expect(download.getAttribute("href")).toBe(image.getAttribute("src"));
});
