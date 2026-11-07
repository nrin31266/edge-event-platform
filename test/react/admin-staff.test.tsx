import { StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { render } from "./render";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminArea } from "../../src/react-app/features/admin/admin-area";
import { parseAdminRoute } from "../../src/react-app/features/admin/access";
import {
  createAdminAuthClient,
  type AdminAuthClient,
} from "../../src/react-app/features/admin/auth-client";

const auth = vi.hoisted(() => ({ client: null as AdminAuthClient | null }));
vi.mock("../../src/react-app/features/admin/auth-client", async (original) => ({
  ...(await original<
    typeof import("../../src/react-app/features/admin/auth-client")
  >()),
  get authClient() {
    if (!auth.client) throw new Error("Missing test client");
    return auth.client;
  },
}));

const now = Date.UTC(2026, 10, 7);
const staff = {
  id: "staff-a",
  name: "Nhân viên A",
  email: "staff-a@example.test",
  role: "staff",
  createdAt: new Date(now).toISOString(),
};
function session(id = "admin-a", role = "admin") {
  return {
    user: {
      id,
      name: id,
      email: `${id}@example.test`,
      role,
      emailVerified: false,
      image: null,
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    session: {
      id: `session-${id}`,
      userId: id,
      token: "test-only-session",
      expiresAt: new Date(now + 3_600_000).toISOString(),
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
      ipAddress: null,
      userAgent: null,
    },
  };
}
function deferred() {
  let resolve!: (value: Response) => void;
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
let getSession: () => Promise<Response>;
let list: () => Promise<Response>;
let create: () => Promise<Response>;
let posts: unknown[];
let gets: number;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
  window.history.replaceState(null, "", "/admin/staff");
  vi.spyOn(window.location, "replace").mockImplementation(() => {});
  getSession = async () => Response.json(session());
  list = async () => Response.json([staff]);
  create = async () => Response.json(staff, { status: 201 });
  posts = [];
  gets = 0;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const path = new URL(
      input instanceof Request ? input.url : String(input),
      "http://localhost:5173",
    ).pathname;
    if (path === "/api/auth/get-session") return getSession();
    if (path === "/api/admin/staff") {
      if (init?.method === "POST") {
        posts.push(JSON.parse(String(init.body)) as unknown);
        return create();
      }
      gets++;
      return list();
    }
    throw new Error(`Unexpected request ${path}`);
  });
  auth.client = createAdminAuthClient({
    baseURL: "http://localhost:5173",
    fetch: (...args) => globalThis.fetch(...args),
  });
});
afterEach(async () => {
  cleanup();
  await act(async () => vi.advanceTimersByTimeAsync(1_001));
  vi.clearAllTimers();
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
});
async function settle() {
  await act(async () => vi.advanceTimersByTimeAsync(0));
}
async function mount() {
  const route = parseAdminRoute(new URL(window.location.href));
  expect(route).toBe("staff");
  if (!route) throw new Error("Route missing");
  render(
    <StrictMode>
      <AdminArea route={route} />
    </StrictMode>,
  );
  await settle();
}
function fill() {
  fireEvent.change(screen.getByLabelText("Họ tên"), {
    target: { value: "  Nhân viên A  " },
  });
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: " Staff-A@Example.test " },
  });
  fireEvent.change(screen.getByLabelText("Mật khẩu ban đầu"), {
    target: { value: "TestOnly!2026" },
  });
}
function form() {
  const node = screen.getByLabelText("Họ tên").closest("form");
  if (!node) throw new Error("Missing form");
  return node;
}
function error(status: number, code: string) {
  return Response.json(
    {
      error: {
        code,
        message: "TestOnly!2026",
        details: [{ path: "password", message: "TestOnly!2026" }],
      },
    },
    { status },
  );
}

it("renders real Staff fields and navigation on a directly opened route", async () => {
  await mount();
  expect(
    screen.getByRole("heading", { name: "Nhân sự", level: 1 }),
  ).toBeTruthy();
  expect(screen.getAllByText("staff-a@example.test").length).toBeGreaterThan(0);
  expect(
    screen.getByRole("link", { name: "Nhân sự" }).getAttribute("aria-current"),
  ).toBe("page");
  expect(
    screen.getByRole("link", { name: "Thống kê" }).getAttribute("href"),
  ).toBe("/admin/analytics");
});
it("shows loading then the empty state and can retry a failed list", async () => {
  const pending = deferred();
  list = () => pending.promise;
  await mount();
  expect(screen.getByText("Đang tải dữ liệu…")).toBeTruthy();
  await act(async () => pending.resolve(error(500, "INTERNAL_ERROR")));
  expect(screen.getByRole("button", { name: "Thử lại" })).toBeTruthy();
  list = async () => Response.json([]);
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  await settle();
  expect(screen.getByText("Chưa có nhân viên")).toBeTruthy();
});
it.each([
  ["Họ tên", "A"],
  ["Email", "wrong-email"],
  ["Mật khẩu ban đầu", "short"],
])("validates %s before sending a request", async (label, value) => {
  await mount();
  fill();
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.submit(form());
  await settle();
  expect(screen.getByLabelText(label).getAttribute("aria-invalid")).toBe(
    "true",
  );
  expect(document.activeElement).toBe(screen.getByLabelText(label));
  expect(posts).toHaveLength(0);
});
it("requires all fields", async () => {
  await mount();
  fireEvent.submit(form());
  await settle();
  for (const label of ["Họ tên", "Email", "Mật khẩu ban đầu"])
    expect(screen.getByLabelText(label).getAttribute("aria-invalid")).toBe(
      "true",
    );
  expect(posts).toHaveLength(0);
});
it("creates once, clears the password and refreshes the list without storing or logging credentials", async () => {
  const log = vi.spyOn(console, "log");
  const warn = vi.spyOn(console, "warn");
  const err = vi.spyOn(console, "error");
  const local = vi.spyOn(Storage.prototype, "setItem");
  list = async () => Response.json([]);
  await mount();
  fill();
  const initialGets = gets;
  const pending = deferred();
  create = () => pending.promise;
  const node = form();
  fireEvent.submit(node);
  fireEvent.submit(node);
  expect(posts).toEqual([
    {
      name: "Nhân viên A",
      email: "staff-a@example.test",
      password: "TestOnly!2026",
    },
  ]);
  expect(
    screen.getByRole("button", { name: "Đang tạo…" }).hasAttribute("disabled"),
  ).toBe(true);
  list = async () => Response.json([staff]);
  await act(async () => pending.resolve(Response.json(staff, { status: 201 })));
  await settle();
  expect(screen.getByText("Đã tạo tài khoản Staff")).toBeTruthy();
  expect(
    (screen.getByLabelText("Mật khẩu ban đầu") as HTMLInputElement).value,
  ).toBe("");
  expect(gets).toBeGreaterThan(initialGets);
  expect(screen.getAllByText("staff-a@example.test").length).toBeGreaterThan(0);
  expect(document.body.textContent).not.toContain("TestOnly!2026");
  for (const spy of [log, warn, err, local])
    expect(JSON.stringify(spy.mock.calls)).not.toContain("TestOnly!2026");
});
it("maps duplicate email without echoing API payloads and allows an explicit retry", async () => {
  await mount();
  fill();
  create = async () => error(409, "CONFLICT");
  fireEvent.submit(form());
  await settle();
  expect(screen.getByLabelText("Email").getAttribute("aria-invalid")).toBe(
    "true",
  );
  expect(document.body.textContent).not.toContain("TestOnly!2026");
  create = async () => Response.json(staff, { status: 201 });
  fireEvent.submit(form());
  await settle();
  expect(screen.getByText("Đã tạo tài khoản Staff")).toBeTruthy();
  expect(posts).toHaveLength(2);
});
it("shows a network failure without losing the draft", async () => {
  await mount();
  fill();
  create = async () => {
    throw new TypeError("offline");
  };
  fireEvent.submit(form());
  await settle();
  expect(screen.getByText("Chưa thể tạo tài khoản")).toBeTruthy();
  expect((screen.getByLabelText("Họ tên") as HTMLInputElement).value).toBe(
    "  Nhân viên A  ",
  );
});
it.each([401, 403])("fails closed on list HTTP %s", async (status) => {
  list = async () =>
    error(status, status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN");
  await mount();
  expect(screen.queryByLabelText("Mật khẩu ban đầu")).toBeNull();
  if (status === 401)
    expect(window.location.replace).toHaveBeenCalledWith(
      expect.stringMatching(/^\/login(?:\?|$)/),
    );
  else expect(screen.getByText("Không đủ quyền truy cập")).toBeTruthy();
  expect(posts).toHaveLength(0);
});
it.each([401, 403])(
  "clears credentials and disables further creation after POST HTTP %s",
  async (status) => {
    await mount();
    fill();
    const original = form();
    create = async () =>
      error(status, status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN");
    fireEvent.submit(original);
    await settle();
    expect(original.isConnected).toBe(false);
    expect(screen.queryByLabelText("Mật khẩu ban đầu")).toBeNull();
    if (status === 401)
      expect(window.location.replace).toHaveBeenCalledWith(
        expect.stringMatching(/^\/login(?:\?|$)/),
      );
    expect(posts).toHaveLength(1);
  },
);
it.each([null, session("staff-a", "staff")])(
  "never fetches Staff data without an Admin session",
  async (data) => {
    getSession = async () => Response.json(data);
    await mount();
    expect(gets).toBe(0);
    expect(screen.queryByLabelText("Mật khẩu ban đầu")).toBeNull();
  },
);
it("preserves the draft and pending create across same-Admin revalidation without duplicate submits", async () => {
  await mount();
  fill();
  const node = form();
  const saving = deferred();
  create = () => saving.promise;
  fireEvent.submit(node);
  const refreshing = deferred();
  getSession = () => refreshing.promise;
  await act(async () => {
    auth.client?.$store.notify("$sessionSignal");
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(node.isConnected).toBe(true);
  expect(node.closest("[hidden][inert]")).toBeTruthy();
  fireEvent.submit(node);
  expect(posts).toHaveLength(1);
  await act(async () => refreshing.resolve(Response.json(session())));
  expect(form()).toBe(node);
  expect((screen.getByLabelText("Họ tên") as HTMLInputElement).value).toBe(
    "  Nhân viên A  ",
  );
  fireEvent.submit(node);
  expect(posts).toHaveLength(1);
  await act(async () => saving.resolve(Response.json(staff, { status: 201 })));
  await settle();
  expect(screen.getByText("Đã tạo tài khoản Staff")).toBeTruthy();
});
it("discards credentials and late save results when identity changes", async () => {
  await mount();
  fill();
  const saving = deferred();
  create = () => saving.promise;
  fireEvent.submit(form());
  getSession = async () => Response.json(session("admin-b"));
  await act(async () => {
    auth.client?.$store.notify("$sessionSignal");
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(
    (screen.getByLabelText("Mật khẩu ban đầu") as HTMLInputElement).value,
  ).toBe("");
  await act(async () => saving.resolve(Response.json(staff, { status: 201 })));
  expect(screen.queryByText("Đã tạo tài khoản Staff")).toBeNull();
  expect(within(form()).queryByText("TestOnly!2026")).toBeNull();
});

it("retains unsaved Staff fields but blocks new mutations during session revalidation", async () => {
  await mount();
  fill();
  const original = form();
  const pending = deferred();
  getSession = () => pending.promise;
  await act(async () => {
    auth.client?.$store.notify("$sessionSignal");
    await vi.advanceTimersByTimeAsync(0);
  });
  fireEvent.submit(original);
  expect(posts).toHaveLength(0);
  expect(original.closest("[hidden][inert]")).toBeTruthy();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(450);
    pending.resolve(Response.json(session()));
  });
  expect(form()).toBe(original);
  expect(
    (screen.getByLabelText("Mật khẩu ban đầu") as HTMLInputElement).value,
  ).toBe("TestOnly!2026");
});
it("destroys the Staff form on revoked session and ignores a late create response", async () => {
  await mount();
  fill();
  const original = form();
  const saving = deferred();
  create = () => saving.promise;
  fireEvent.submit(original);
  getSession = async () => Response.json(null);
  await act(async () => {
    auth.client?.$store.notify("$sessionSignal");
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(original.isConnected).toBe(false);
  expect(window.location.replace).toHaveBeenCalledWith(
    expect.stringMatching(/^\/login(?:\?|$)/),
  );
  await act(async () => saving.resolve(Response.json(staff, { status: 201 })));
  expect(screen.queryByText("Đã tạo tài khoản Staff")).toBeNull();
});
it("maps server validation fields using safe messages", async () => {
  await mount();
  fill();
  create = async () => error(400, "VALIDATION_ERROR");
  fireEvent.submit(form());
  await settle();
  expect(
    screen.getByLabelText("Mật khẩu ban đầu").getAttribute("aria-invalid"),
  ).toBe("true");
  expect(document.body.textContent).not.toContain("TestOnly!2026");
});
