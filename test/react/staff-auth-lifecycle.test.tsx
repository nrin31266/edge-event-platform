import { StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
} from "@testing-library/react";
import { render } from "./render";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import StaffPage from "../../src/react-app/features/checkin/staff-page";

const token = "tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca";
const staffA = {
  id: "staff-a",
  email: "staff-a@example.test",
  name: "Staff A",
  role: "staff",
};
const staffB = {
  id: "staff-b",
  email: "staff-b@example.test",
  name: "Staff B",
  role: "staff",
};
const unauthorized = () =>
  Response.json(
    { error: { code: "UNAUTHENTICATED", message: "Expired" } },
    { status: 401 },
  );

beforeEach(() => {
  vi.spyOn(window.location, "replace").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

function deferredResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function mockApi(checkin: Promise<Response>) {
  window.history.replaceState(null, "", "/staff/events/evt_demo/check-in");
  let signedIn = staffA;
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (path) => {
    switch (path) {
      case "/api/auth/get-session":
        return Response.json({
          user: signedIn,
          session: { expiresAt: new Date(Date.now() + 3600000).toISOString() },
        });
      case "/api/auth/sign-out":
        return Response.json({ success: true });
      case "/api/auth/sign-in/email":
        signedIn = staffB;
        return Response.json({ user: staffB });
      case "/api/staff/events/evt_demo":
        return Response.json({
          id: "evt_demo",
          title: "Demo",
          slug: "demo",
          location: "Hall A",
          startTime: 1800000000000,
          endTime: 1800003600000,
          status: "published",
          maxCapacity: 10,
          currentRegistrations: 1,
          checkedIn: 0,
        });
      case "/api/check-in":
        return checkin;
      default:
        throw new Error("Unexpected request in Staff lifecycle test");
    }
  });
}

async function scan() {
  fireEvent.change(await screen.findByLabelText("Nhập mã QR thủ công"), {
    target: { value: token },
  });
  fireEvent.click(screen.getByRole("button", { name: "Xác thực mã nhập" }));
  await screen.findByText("Đang xác thực vé…");
}

async function signOutAndSignInAsB() {
  fireEvent.click(screen.getByRole("button", { name: /^Tài khoản/ }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Đăng xuất" }));
  await screen.findByRole("button", { name: "Đăng nhập lại" });
  // Simulate returning from the shared login while retaining the page owner.
  await act(async () => {
    await globalThis.fetch("/api/auth/sign-in/email", { method: "POST" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await screen.findByRole("button", { name: "Tài khoản Staff B" });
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

  expect(
    screen.getByRole("button", { name: "Tài khoản Staff B" }),
  ).toBeTruthy();
  expect(screen.queryByText("Phiên đã hết hạn. Hãy đăng nhập lại.")).toBeNull();
  expect(await screen.findByLabelText("Nhập mã QR thủ công")).toBeTruthy();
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
  expect(screen.getByRole("button", { name: "Đăng nhập lại" })).toBeTruthy();
  expect(window.location.replace).toHaveBeenCalledWith(
    "/login?next=%2Fstaff%2Fevents%2Fevt_demo%2Fcheck-in",
  );
  expect(screen.queryByLabelText("Mã sự kiện")).toBeNull();
});
