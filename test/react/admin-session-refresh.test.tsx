import { StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  createAdminAuthClient,
  type AdminAuthClient,
} from "../../src/react-app/features/admin/auth-client";
import { AdminArea } from "../../src/react-app/features/admin/admin-area";

// Fresh real Better Auth client per case; only HTTP transport is controlled.
// The form, guard, shell, submitter, polling and visibility manager are real.
const auth = vi.hoisted(() => ({ client: null as AdminAuthClient | null }));
vi.mock(
  "../../src/react-app/features/admin/auth-client",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../../src/react-app/features/admin/auth-client")
      >();
    return {
      ...actual,
      get authClient() {
        if (!auth.client) throw new Error("Test auth client not initialized");
        return auth.client;
      },
    };
  },
);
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

const now = Date.UTC(2026, 10, 7, 6);
function session(id = "admin-a", role = "admin", expiresAt = now + 3_600_000) {
  return {
    user: {
      id,
      name: id,
      email: `${id}@example.test`,
      emailVerified: false,
      image: null,
      role,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    session: {
      id: `session-${id}`,
      userId: id,
      token: "test-only-session-token",
      expiresAt: new Date(expiresAt).toISOString(),
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
      ipAddress: null,
      userAgent: null,
    },
  };
}
const event = {
  id: "evt_edit",
  title: "Original event",
  slug: "original-event",
  description: "Original description",
  location: "Hall A",
  startTime: now + 86_400_000,
  endTime: now + 90_000_000,
  maxCapacity: 30,
  currentRegistrations: 0,
  status: "draft",
  createdBy: "admin-a",
  createdAt: now,
  updatedAt: now,
};
function deferred() {
  let resolve!: (value: Response) => void;
  const promise = new Promise<Response>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}
let sessionReply: () => Promise<Response>;
let saveReply: () => Promise<Response>;
let mutations: { method: string; body: unknown }[];
let sessionRequests: number;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  vi.spyOn(window.location, "replace").mockImplementation(() => {});
  sessionReply = async () => Response.json(session());
  saveReply = async () =>
    Response.json({
      ...event,
      title: "Draft title",
      description: "Draft description",
    });
  mutations = [];
  sessionRequests = 0;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const path = new URL(
      input instanceof Request ? input.url : String(input),
      "http://localhost:5173",
    ).pathname;
    if (path === "/api/auth/get-session") {
      sessionRequests++;
      return sessionReply();
    }
    if (path === "/api/auth/sign-out") {
      sessionReply = async () => Response.json(null);
      return Response.json({ success: true });
    }
    if (path.startsWith("/api/admin/events")) {
      if (init?.method === "POST" || init?.method === "PATCH") {
        mutations.push({
          method: init.method,
          body: JSON.parse(String(init.body)) as unknown,
        });
        return saveReply();
      }
      return Response.json(event);
    }
    throw new Error(`Unexpected test request ${path}`);
  });
  auth.client = createAdminAuthClient({
    baseURL: "http://localhost:5173",
    fetch: (...args) => globalThis.fetch(...args),
  });
});
afterEach(async () => {
  cleanup();
  // Better Auth's nanostore deliberately delays unsubscribe by one second.
  await act(async () => vi.advanceTimersByTimeAsync(1_001));
  vi.clearAllTimers();
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
});
async function mount(edit = false) {
  window.history.replaceState(
    null,
    "",
    edit ? "/admin/events/evt_edit/edit" : "/admin/events/new",
  );
  render(
    <StrictMode>
      <AdminArea route="events" />
    </StrictMode>,
  );
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(screen.getByLabelText(/Tên sự kiện/)).toBeTruthy();
}
function draft() {
  fireEvent.change(screen.getByLabelText(/Tên sự kiện/), {
    target: { value: "Draft title" },
  });
  fireEvent.change(screen.getByLabelText("Mô tả"), {
    target: { value: "Draft description" },
  });
}
function fillCreate() {
  draft();
  for (const [label, value] of [
    ["Slug", "draft-title"],
    ["Địa điểm", "Hall B"],
    ["Bắt đầu", "2026-11-10T08:00"],
    ["Kết thúc", "2026-11-10T10:00"],
  ]) {
    fireEvent.change(screen.getByLabelText(new RegExp(label)), {
      target: { value },
    });
  }
}
function form() {
  const node = screen.getByLabelText(/Tên sự kiện/).closest("form");
  if (!node) throw new Error("Missing event form");
  return node;
}
async function refresh(response: Promise<Response>) {
  sessionReply = () => response;
  await act(async () => {
    auth.client?.$store.notify("$sessionSignal");
    await vi.advanceTimersByTimeAsync(0);
  });
}
async function complete(
  request: ReturnType<typeof deferred>,
  response = Response.json(session()),
) {
  await act(async () => {
    request.resolve(response);
  });
}
function assertDraft() {
  expect(screen.getByLabelText(/Tên sự kiện/).closest("[hidden]")).toBeNull();
  expect((screen.getByLabelText(/Tên sự kiện/) as HTMLInputElement).value).toBe(
    "Draft title",
  );
  expect((screen.getByLabelText("Mô tả") as HTMLTextAreaElement).value).toBe(
    "Draft description",
  );
}
function leavingIsBlocked() {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}
function cachedPageEvent(type: "pagehide" | "pageshow") {
  // Happy DOM aliases PageTransitionEvent to Event and drops its init.persisted.
  // Supply only that browser event metadata; keep the real guard/event handlers.
  const event = new Event(type);
  Object.defineProperty(event, "persisted", { value: true });
  return event;
}

it.each([false, true])(
  "preserves dirty create/edit DOM and blocks new submits during a delayed same-Admin refresh (edit=%s)",
  async (edit) => {
    await mount(edit);
    draft();
    const original = form();
    const pending = deferred();
    await refresh(pending.promise);
    expect(screen.getByText("Đang kiểm tra phiên đăng nhập…")).toBeTruthy();
    expect(original.isConnected).toBe(true);
    expect(original.closest("[hidden][inert]")).toBeTruthy();
    fireEvent.submit(original); // Also block programmatic submits, beyond inert UI.
    expect(mutations).toHaveLength(0);
    await act(async () => vi.advanceTimersByTimeAsync(450));
    await complete(pending);
    expect(form()).toBe(original);
    assertDraft();
  },
);
it.each([false, true])(
  "keeps pending save ownership, result and duplicate lock across revalidation (edit=%s)",
  async (edit) => {
    await mount(edit);
    if (edit) draft();
    else fillCreate();
    const original = form();
    const saving = deferred();
    saveReply = () => saving.promise;
    fireEvent.submit(original);
    fireEvent.submit(original);
    expect(mutations).toHaveLength(1);
    const pending = deferred();
    await refresh(pending.promise);
    await complete(pending);
    expect(form()).toBe(original);
    expect(
      screen
        .getByRole("button", { name: "Đang lưu…" })
        .hasAttribute("disabled"),
    ).toBe(true);
    fireEvent.submit(form());
    expect(mutations).toHaveLength(1);
    await complete(saving, Response.json({ ...event, title: "Draft title" }));
    expect(
      screen.getByText(edit ? "Đã lưu thay đổi" : "Đã tạo bản nháp"),
    ).toBeTruthy();
    expect(leavingIsBlocked()).toBe(false);
  },
);
it("retains a save that completes while access is still being checked", async () => {
  await mount();
  fillCreate();
  const saving = deferred();
  saveReply = () => saving.promise;
  fireEvent.submit(form());
  const pending = deferred();
  await refresh(pending.promise);
  await complete(saving, Response.json(event));
  expect(screen.queryByRole("link", { name: "Xem sự kiện" })).toBeNull();
  await complete(pending);
  expect(screen.getByText("Đã tạo bản nháp")).toBeTruthy();
  expect(mutations).toHaveLength(1);
});
it.each([null, session("admin-a", "admin", now - 1)])(
  "destroys drafts and blocks access when session is revoked/expired",
  async (result) => {
    await mount();
    fillCreate();
    const original = form();
    await refresh(Promise.resolve(Response.json(result)));
    expect(original.isConnected).toBe(false);
    expect(screen.queryByLabelText(/Tên sự kiện/)).toBeNull();
    expect(window.location.replace).toHaveBeenCalledWith("/admin/login");
    expect(mutations).toHaveLength(0);
  },
);
it("rejects cached access at the local expiry deadline even when refresh is pending", async () => {
  sessionReply = async () =>
    Response.json(session("admin-a", "admin", now + 1_000));
  await mount();
  fillCreate();
  const original = form();
  const pending = deferred();
  sessionReply = () => pending.promise;
  await act(async () => vi.advanceTimersByTimeAsync(1_001));
  expect(original.isConnected).toBe(false);
  expect(window.location.replace).toHaveBeenCalledWith("/admin/login");
  expect(mutations).toHaveLength(0);
  await complete(pending, Response.json(null));
});
it("removes Admin forms when the refreshed user is Staff", async () => {
  await mount();
  draft();
  const original = form();
  await refresh(Promise.resolve(Response.json(session("admin-a", "staff"))));
  expect(original.isConnected).toBe(false);
  expect(screen.getByText("Bạn chưa có quyền quản trị")).toBeTruthy();
  expect(screen.queryByLabelText(/Tên sự kiện/)).toBeNull();
});
it("does not reuse another Admin's draft or publish their late save result", async () => {
  await mount();
  fillCreate();
  const original = form();
  const saving = deferred();
  saveReply = () => saving.promise;
  fireEvent.submit(original);
  await refresh(Promise.resolve(Response.json(session("admin-b"))));
  expect(original.isConnected).toBe(false);
  expect((screen.getByLabelText(/Tên sự kiện/) as HTMLInputElement).value).toBe(
    "",
  );
  await complete(saving, Response.json(event));
  expect(screen.queryByText("Đã tạo bản nháp")).toBeNull();
  expect((screen.getByLabelText("Mô tả") as HTMLTextAreaElement).value).toBe(
    "",
  );
});
it("preserves the dirty form through the real 60-second Better Auth polling", async () => {
  await mount();
  draft();
  const original = form();
  const count = sessionRequests;
  const pending = deferred();
  sessionReply = () => pending.promise;
  await act(async () => vi.advanceTimersByTimeAsync(60_001));
  expect(sessionRequests).toBeGreaterThan(count);
  expect(original.isConnected).toBe(true);
  await complete(pending);
  assertDraft();
});
it("preserves dirty values through actual visibilitychange revalidation", async () => {
  await mount();
  draft();
  const original = form();
  const count = sessionRequests;
  const pending = deferred();
  sessionReply = () => pending.promise;
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(sessionRequests).toBeGreaterThan(count);
  expect(original.isConnected).toBe(true);
  await complete(pending);
  assertDraft();
});
it("hides but preserves dirty state through back/forward-cache restoration", async () => {
  await mount();
  draft();
  const original = form();
  act(() => window.dispatchEvent(cachedPageEvent("pagehide")));
  expect(original.isConnected).toBe(true);
  expect(original.closest("[hidden][inert]")).toBeTruthy();
  const pending = deferred();
  sessionReply = () => pending.promise;
  await act(async () => {
    window.dispatchEvent(cachedPageEvent("pageshow"));
    await vi.advanceTimersByTimeAsync(0);
  });
  fireEvent.submit(original);
  expect(mutations).toHaveLength(0);
  await complete(pending);
  expect(form()).toBe(original);
  assertDraft();
});
it("warns only for unsaved changes and clears dirty status after successful save", async () => {
  await mount();
  expect(leavingIsBlocked()).toBe(false);
  fillCreate();
  expect(leavingIsBlocked()).toBe(true);
  fireEvent.submit(form());
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(screen.getByText("Đã tạo bản nháp")).toBeTruthy();
  expect(leavingIsBlocked()).toBe(false);
});

it("closes the mutation gate synchronously on visibility restoration before the auth store refetch starts", async () => {
  await mount();
  fillCreate();
  const original = form();
  let visible = false;
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() =>
    visible ? "visible" : "hidden",
  );
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  const pending = deferred();
  sessionReply = () => pending.promise;
  act(() => {
    visible = true;
    document.dispatchEvent(new Event("visibilitychange"));
    fireEvent.submit(original);
  });
  expect(mutations).toHaveLength(0);
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(original.isConnected).toBe(true);
  expect(original.closest("[hidden][inert]")).toBeTruthy();
  await complete(pending);
  assertDraft();
});

it("removes the open mobile sidebar portal while retaining the form", async () => {
  vi.spyOn(window, "innerWidth", "get").mockReturnValue(375);
  await mount();
  draft();
  const original = form();
  fireEvent.click(
    screen.getByRole("button", { name: "Mở hoặc đóng menu quản trị" }),
  );
  await act(async () => vi.advanceTimersByTimeAsync(40));
  expect(screen.getByRole("dialog")).toBeTruthy();
  const pending = deferred();
  await refresh(pending.promise);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(original.isConnected).toBe(true);
  await complete(pending);
  assertDraft();
});

it("clears drafts on real logout and does not resurrect them on a later login of the same Admin", async () => {
  await mount();
  draft();
  const original = form();
  fireEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));
  // Better Auth publishes sign-out's session signal after 10ms.
  await act(async () => vi.advanceTimersByTimeAsync(10));
  expect(original.isConnected).toBe(false);
  expect(leavingIsBlocked()).toBe(false);
  expect(window.location.replace).toHaveBeenCalledWith("/admin/login");
  await refresh(Promise.resolve(Response.json(session())));
  expect((screen.getByLabelText(/Tên sự kiện/) as HTMLInputElement).value).toBe(
    "",
  );
});

it("retains failed-save input and permits retry only after access is confirmed", async () => {
  await mount();
  fillCreate();
  const original = form();
  const saving = deferred();
  saveReply = () => saving.promise;
  fireEvent.submit(original);
  const pending = deferred();
  await refresh(pending.promise);
  await complete(
    saving,
    Response.json(
      { error: { code: "INTERNAL_ERROR", message: "Test server failure" } },
      { status: 500 },
    ),
  );
  fireEvent.submit(original);
  expect(mutations).toHaveLength(1);
  await complete(pending);
  expect(screen.getByText("Chưa thể lưu sự kiện")).toBeTruthy();
  assertDraft();
  expect(leavingIsBlocked()).toBe(true);
  saveReply = async () => Response.json(event);
  fireEvent.submit(form());
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(mutations).toHaveLength(2);
  expect(screen.getByText("Đã tạo bản nháp")).toBeTruthy();
});

it("drops the form if a BFCache restore finds a revoked session", async () => {
  await mount();
  draft();
  const original = form();
  act(() => window.dispatchEvent(cachedPageEvent("pagehide")));
  const pending = deferred();
  sessionReply = () => pending.promise;
  await act(async () => {
    window.dispatchEvent(cachedPageEvent("pageshow"));
    await vi.advanceTimersByTimeAsync(0);
  });
  await complete(pending, Response.json(null));
  expect(original.isConnected).toBe(false);
  expect(window.location.replace).toHaveBeenCalledWith("/admin/login");
  expect(leavingIsBlocked()).toBe(false);
});
