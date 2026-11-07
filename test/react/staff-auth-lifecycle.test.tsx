import { StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import StaffPage from "../../src/react-app/features/checkin/staff-page";

const token = "tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca";
const staffA = { name: "Staff A", role: "staff" };
const staffB = { name: "Staff B", role: "staff" };
const unauthorized = () =>
  Response.json(
    { error: { code: "UNAUTHENTICATED", message: "Expired" } },
    { status: 401 },
  );

afterEach(cleanup);

function deferredResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function mockApi(checkin: Promise<Response>) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (path) => {
    switch (path) {
      case "/api/auth/get-session":
        return Response.json({ user: staffA });
      case "/api/auth/sign-out":
        return Response.json({ success: true });
      case "/api/auth/sign-in/email":
        return Response.json({ user: staffB });
      case "/api/check-in":
        return checkin;
      default:
        throw new Error("Unexpected request in Staff lifecycle test");
    }
  });
}

async function scan() {
  fireEvent.change(await screen.findByLabelText("Mã sự kiện"), {
    target: { value: "evt_demo" },
  });
  fireEvent.change(screen.getByLabelText("Nhập mã QR thủ công"), {
    target: { value: token },
  });
  fireEvent.click(screen.getByRole("button", { name: "Xác thực mã nhập" }));
  await screen.findByText("Đang xác thực vé…");
}

async function signOutAndSignInAsB() {
  fireEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));
  fireEvent.change(await screen.findByLabelText("Email"), {
    target: { value: "staff-b@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Mật khẩu"), {
    target: { value: "test-password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
  await screen.findByText("Staff B · staff");
}

it("keeps Staff B signed in when Staff A's unmounted scanner receives a deferred 401", async () => {
  const response = deferredResponse();
  const fetchSpy = mockApi(response.promise);
  render(
    <StrictMode>
      <StaffPage />
    </StrictMode>,
  );
  await scan();
  await signOutAndSignInAsB();

  await act(async () => response.resolve(unauthorized()));

  expect(screen.getByText("Staff B · staff")).toBeTruthy();
  expect(screen.queryByText("Phiên đã hết hạn. Hãy đăng nhập lại.")).toBeNull();
  expect(screen.getByLabelText("Mã sự kiện")).toBeTruthy();
  expect(
    fetchSpy.mock.calls.filter(([path]) => path === "/api/check-in"),
  ).toHaveLength(1);
});

it("still expires the current Staff session when its active scanner receives 401", async () => {
  const response = deferredResponse();
  mockApi(response.promise);
  render(<StaffPage />);
  await scan();

  await act(async () => response.resolve(unauthorized()));

  await waitFor(() =>
    expect(
      screen.getByText("Phiên đã hết hạn. Hãy đăng nhập lại."),
    ).toBeTruthy(),
  );
  expect(screen.getByRole("button", { name: "Đăng nhập" })).toBeTruthy();
  expect(screen.queryByLabelText("Mã sự kiện")).toBeNull();
});
