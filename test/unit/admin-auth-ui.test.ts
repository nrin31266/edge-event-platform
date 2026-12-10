import { describe, expect, it } from "vitest";
import { createAdminAuthClient } from "../../src/react-app/features/admin/auth-client";
import {
  createLoginSubmitter,
  signOutAdmin,
} from "../../src/react-app/features/admin/auth-actions";
import {
  getAdminAccess,
  parseAdminRoute,
} from "../../src/react-app/features/admin/access";
import { parseEventRoute } from "../../src/react-app/features/events/navigation";
import { parseTicketRoute } from "../../src/react-app/features/tickets/navigation";

const now = Date.UTC(2026, 10, 6);
const session = (role = "admin") => ({
  user: {
    id: "test-user",
    name: "Local Admin",
    email: "admin@example.test",
    role,
  },
  session: { expiresAt: new Date(now + 60_000).toISOString() },
});
const query = (data: unknown) => ({
  data,
  isPending: false,
  isRefetching: false,
  error: null,
});
const verified = {
  user: {
    id: "test-user",
    name: "Local Admin",
    email: "admin@example.test",
    role: "admin" as const,
  },
  expiresAt: now + 60_000,
};
const values = {
  email: " ADMIN@EXAMPLE.TEST ",
  password: "  ExamplePassword!  ",
};
function client(fetch: typeof globalThis.fetch) {
  return createAdminAuthClient({ baseURL: "https://example.test", fetch });
}

describe("admin navigation and session guard", () => {
  it("recognizes direct/reloaded admin URLs without taking over public URLs", () => {
    expect(parseAdminRoute(new URL("https://example.test/admin"))).toBe(
      "dashboard",
    );
    expect(parseAdminRoute(new URL("https://example.test/admin/login/"))).toBe(
      "login",
    );
    expect(
      parseAdminRoute(new URL("https://example.test/admin/unknown")),
    ).toBeNull();
    for (const path of [
      "/events",
      "/events/cloud/register",
      "/ticket/EVT-TEST?token=tkn_test",
    ]) {
      expect(parseAdminRoute(new URL(path, "https://example.test"))).toBeNull();
    }
    expect(
      parseEventRoute(new URL("https://example.test/events?page=2")),
    ).toEqual({ kind: "list", page: 2 });
    expect(
      parseEventRoute(new URL("https://example.test/events/cloud/register")),
    ).toEqual({ kind: "registration", slug: "cloud", page: 1 });
    expect(
      parseTicketRoute(
        new URL("https://example.test/ticket/EVT-TEST?token=tkn_test"),
      ),
    ).toEqual({ ticketCode: "EVT-TEST", token: "tkn_test" });
  });
  it("treats 200 null as anonymous", () => {
    expect(getAdminAccess(query(null), now)).toEqual({ kind: "anonymous" });
  });
  it("distinguishes initial load from a blocked revalidation with valid cached Admin identity", () => {
    expect(getAdminAccess({ ...query(null), isPending: true }, now)).toEqual({
      kind: "loading",
    });
    expect(
      getAdminAccess(
        { ...query(session()), isRefetching: true },
        now,
        verified,
      ),
    ).toMatchObject({
      kind: "revalidating",
      user: { id: "test-user", role: "admin" },
    });
  });
  it("does not preserve expired or forbidden access just because a refresh is pending", () => {
    expect(
      getAdminAccess({ ...query(session()), isRefetching: true }, now + 60_000),
    ).toEqual({ kind: "anonymous" });
    expect(
      getAdminAccess({ ...query(session("staff")), isRefetching: true }, now)
        .kind,
    ).toBe("forbidden");
    expect(getAdminAccess({ ...query(null), isRefetching: true }, now)).toEqual(
      { kind: "loading" },
    );
  });
  it("allows only a valid unexpired admin session and strips session tokens", () => {
    expect(getAdminAccess(query(session()), now)).toEqual({
      kind: "admin",
      user: {
        id: "test-user",
        name: "Local Admin",
        email: "admin@example.test",
        role: "admin",
      },
    });
    expect(getAdminAccess(query(session()), now + 60_000)).toEqual({
      kind: "anonymous",
    });
    expect(
      getAdminAccess(
        query({ ...session(), session: { expiresAt: "invalid" } }),
        now,
      ).kind,
    ).toBe("error");
    expect(getAdminAccess(query({ user: session().user }), now).kind).toBe(
      "error",
    );
  });
  it("blocks Staff and unknown roles", () => {
    expect(getAdminAccess(query(session("staff")), now).kind).toBe("forbidden");
    expect(getAdminAccess(query(session("owner")), now).kind).toBe("error");
  });
  it("fails closed without a verified owner even with cached data", () => {
    expect(
      getAdminAccess({ ...query(session()), error: new Error("offline") }, now),
    ).toEqual({ kind: "error" });
    expect(
      getAdminAccess({ ...query(session()), error: { status: 503 } }, now),
    ).toEqual({ kind: "error" });
    expect(
      getAdminAccess({ ...query(session()), isRefetching: true }, now),
    ).toEqual({ kind: "loading" });
  });
  it.each([0, 408, 429, 500, 502, 503, 504, 599])(
    "retains a verified owner as blocked for retryable HTTP %s",
    (status) => {
      expect(
        getAdminAccess(
          { ...query(session()), error: { status } },
          now,
          verified,
        ),
      ).toEqual({ kind: "interrupted", user: verified.user });
    },
  );
  it.each([400, 401, 403, 404, 422])(
    "does not retain cached Admin on nonretryable HTTP %s",
    (status) => {
      expect(
        getAdminAccess(
          { ...query(session()), error: { status } },
          now,
          verified,
        ).kind,
      ).toBe(status === 401 ? "anonymous" : "error");
    },
  );
  it("never treats expired, changed or malformed cache as a retained owner", () => {
    for (const data of [
      null,
      {},
      session("staff"),
      { ...session(), user: { ...session().user, id: "another-admin" } },
    ])
      expect(
        getAdminAccess(
          { ...query(data), error: { status: 503 } },
          now,
          verified,
        ).kind,
      ).toBe("error");
    expect(
      getAdminAccess({ ...query(session()), error: { status: 503 } }, now, {
        ...verified,
        expiresAt: now,
      }).kind,
    ).toBe("error");
  });
});

describe("Better Auth login actions", () => {
  it.each([
    { email: "", password: "" },
    { email: "invalid", password: "12345678" },
    { email: "admin@example.test", password: "short" },
  ])("validates fields before issuing a request", async (input) => {
    let calls = 0;
    const submit = createLoginSubmitter(
      client(async () => {
        calls++;
        throw new Error("unexpected request");
      }),
    );
    const result = await submit(input);
    expect(result.status).toBe("invalid");
    if (result.status === "invalid")
      expect(Object.keys(result.fields).length).toBeGreaterThan(0);
    expect(calls).toBe(0);
  });
  it("normalizes email, keeps password intact and uses the real client endpoint", async () => {
    let requestUrl = "";
    let requestBody: unknown;
    const submit = createLoginSubmitter(
      client(async (input, init) => {
        requestUrl = String(input);
        requestBody = JSON.parse(String(init?.body));
        expect(init?.method).toBe("POST");
        expect(init && "credentials" in init && init.credentials).toBe(
          "include",
        );
        expect(init?.cache).toBe("no-store");
        return Response.json({
          redirect: false,
          token: "test-only-token",
          user: session().user,
        });
      }),
    );
    expect(await submit(values)).toEqual({ status: "success" });
    expect(requestUrl).toBe("https://example.test/api/auth/sign-in/email");
    expect(requestBody).toEqual({
      email: "admin@example.test",
      password: "  ExamplePassword!  ",
    });
  });
  it.each(["admin", "staff1", "staff2", "staff3"])(
    "accepts the demo username %s through the email login endpoint",
    async (username) => {
      let requestBody: unknown;
      const submit = createLoginSubmitter(
        client(async (_input, init) => {
          requestBody = JSON.parse(String(init?.body));
          return Response.json({ user: session().user, redirect: false });
        }),
      );
      expect(
        await submit({ ...values, email: ` ${username.toUpperCase()} ` }),
      ).toEqual({ status: "success" });
      expect(requestBody).toEqual({
        email: `${username}@edge-event-demo.test`,
        password: values.password,
      });
    },
  );
  it.each([401, 403, 429, 500])(
    "shows a safe Vietnamese error for HTTP %i and allows retry",
    async (status) => {
      const submit = createLoginSubmitter(
        client(async () =>
          Response.json(
            {
              code: status === 401 ? "INVALID_EMAIL_OR_PASSWORD" : "ERROR",
              message: "private-server-detail",
            },
            { status },
          ),
        ),
      );
      const result = await submit(values);
      expect(result.status).toBe("error");
      if (result.status === "error") {
        expect(result.message).not.toContain("private-server-detail");
        expect(result.message.length).toBeGreaterThan(10);
        if (status === 401)
          expect(result.message).toContain("Email hoặc mật khẩu");
      }
      expect((await submit(values)).status).toBe("error");
    },
  );
  it("handles thrown network failures", async () => {
    const submit = createLoginSubmitter(
      client(async () => {
        throw new TypeError("private network detail");
      }),
    );
    const result = await submit(values);
    expect(result.status).toBe("error");
    if (result.status === "error")
      expect(result.message).not.toContain("private network detail");
  });
  it("holds a lock before the first await and prevents repeats after success", async () => {
    let release!: (response: Response) => void;
    let notifyStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      notifyStarted = resolve;
    });
    let calls = 0;
    const submit = createLoginSubmitter(
      client(async () => {
        calls++;
        return new Promise<Response>((resolve) => {
          release = resolve;
          notifyStarted();
        });
      }),
    );
    const first = submit(values);
    expect(await submit(values)).toEqual({ status: "ignored" });
    await started;
    release(
      Response.json({
        redirect: false,
        token: "test-only-token",
        user: session().user,
      }),
    );
    expect(await first).toEqual({ status: "success" });
    expect(await submit(values)).toEqual({ status: "ignored" });
    expect(calls).toBe(1);
  });
  it("uses native sign-out and does not report success on server failure", async () => {
    const good = client(async (input, init) => {
      expect(String(input)).toBe("https://example.test/api/auth/sign-out");
      expect(init?.method).toBe("POST");
      return Response.json({ success: true });
    });
    expect(await signOutAdmin(good)).toBeNull();
    expect(
      await signOutAdmin(
        client(async () =>
          Response.json({ code: "ERROR", message: "secret" }, { status: 500 }),
        ),
      ),
    ).toEqual(expect.any(String));
  });
});
