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
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

function deferredResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function mockApi(
  checkin: Promise<Response>,
  sessionReply?: () => Promise<Response>,
) {
  window.history.replaceState(null, "", "/staff/events/evt_demo/check-in");
  let signedIn = staffA;
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (path) => {
    switch (path) {
      case "/api/auth/get-session":
        if (sessionReply) return sessionReply();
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
  fireEvent.click(
    await screen.findByRole("button", { name: "Nhập mã thủ công" }),
  );
  const input = await screen.findByLabelText("Nhập mã QR thủ công");
  await act(async () => {});
  fireEvent.change(input, {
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

it("retains Staff input and an in-flight result through same-user revalidation", async () => {
  const response = deferredResponse();
  const revalidation = deferredResponse();
  let refreshing = false;
  const session = () =>
    Response.json({
      user: staffA,
      session: { expiresAt: new Date(Date.now() + 3600000).toISOString() },
    });
  const fetch = mockApi(response.promise, async () =>
    refreshing ? revalidation.promise : session(),
  );
  render(<StaffPage />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Nhập mã thủ công" }),
  );
  const input = await screen.findByLabelText<HTMLInputElement>(
    "Nhập mã QR thủ công",
  );
  fireEvent.change(input, { target: { value: token } });
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  fireEvent(document, new Event("visibilitychange"));
  expect(screen.getByLabelText("Nhập mã QR thủ công")).toBe(input);
  expect(input.value).toBe(token);
  const form = input.closest("form");
  if (!form) throw new Error("Manual scanner form is missing");
  fireEvent.submit(form);
  expect(
    fetch.mock.calls.filter(([path]) => path === "/api/check-in"),
  ).toHaveLength(0);
  refreshing = true;
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  fireEvent(document, new Event("visibilitychange"));
  fireEvent.submit(form);
  expect(
    fetch.mock.calls.filter(([path]) => path === "/api/check-in"),
  ).toHaveLength(0);
  await act(async () => revalidation.resolve(session()));
  expect(
    screen.getByLabelText<HTMLInputElement>("Nhập mã QR thủ công").value,
  ).toBe(token);
  fireEvent.click(screen.getByRole("button", { name: "Xác thực mã nhập" }));
  await screen.findByText("Đang xác thực vé…");
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  fireEvent(document, new Event("visibilitychange"));
  await act(async () =>
    response.resolve(
      Response.json({
        ticketCode: "EVT-DEMO",
        attendeeName: "Visitor",
        checkedInAt: 1,
      }),
    ),
  );
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  fireEvent(document, new Event("visibilitychange"));
  await screen.findByText(/EVT-DEMO · Visitor/);
  expect(
    fetch.mock.calls.filter(([path]) => path === "/api/check-in"),
  ).toHaveLength(1);
});

it.each([
  "offline",
  "unauthorized",
  "forbidden",
  "invalid",
  "anonymous",
  "different-user",
  "different-role",
] as const)(
  "handles Staff revalidation without leaking the previous owner's input: %s",
  async (outcome) => {
    const initial = () =>
      Response.json({
        user: staffA,
        session: { expiresAt: new Date(Date.now() + 3600000).toISOString() },
      });
    let reply: () => Promise<Response> = async () => initial();
    const fetch = mockApi(Promise.resolve(Response.json({})), () => reply());
    render(<StaffPage />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Nhập mã thủ công" }),
    );
    const input = await screen.findByLabelText<HTMLInputElement>(
      "Nhập mã QR thủ công",
    );
    fireEvent.change(input, { target: { value: token } });
    reply = async () => {
      if (outcome === "offline") throw new TypeError("offline");
      if (outcome === "unauthorized") return unauthorized();
      if (outcome === "forbidden") return Response.json({}, { status: 403 });
      if (outcome === "invalid") return Response.json({ user: {} });
      if (outcome === "anonymous") return Response.json(null);
      return Response.json({
        user:
          outcome === "different-user" ? staffB : { ...staffA, role: "admin" },
        session: { expiresAt: new Date(Date.now() + 3600000).toISOString() },
      });
    };
    fireEvent(document, new Event("visibilitychange"));
    if (outcome === "offline") {
      await screen.findByText("Bàn soát vé đang khóa.");
      expect(screen.getByLabelText("Nhập mã QR thủ công")).toBe(input);
      expect(input.value).toBe(token);
      const form = input.closest("form");
      if (!form) throw new Error("Manual scanner form is missing");
      fireEvent.submit(form);
      expect(
        fetch.mock.calls.filter(([path]) => path === "/api/check-in"),
      ).toHaveLength(0);
      reply = async () => initial();
      fireEvent.click(
        screen.getByRole("button", { name: "Kiểm tra lại phiên" }),
      );
      await waitFor(() =>
        expect(
          screen.getByRole<HTMLButtonElement>("button", {
            name: "Xác thực mã nhập",
          }).disabled,
        ).toBe(false),
      );
      expect(input.value).toBe(token);
    } else if (outcome === "different-user" || outcome === "different-role") {
      await screen.findByRole("button", {
        name: `Tài khoản ${outcome === "different-user" ? "Staff B" : "Staff A"}`,
      });
      await waitFor(() =>
        expect(
          screen.getByLabelText<HTMLInputElement>("Nhập mã QR thủ công").value,
        ).toBe(""),
      );
      expect(screen.getByLabelText("Nhập mã QR thủ công")).not.toBe(input);
    } else {
      await waitFor(() =>
        expect(screen.queryByLabelText("Nhập mã QR thủ công")).toBeNull(),
      );
    }
  },
);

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
