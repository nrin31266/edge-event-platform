import { describe, expect, it } from "vitest";
import { parseAdminRoute } from "../../src/react-app/features/admin/access";
import {
  createAdminEventsApi,
  AdminEventApiError,
} from "../../src/react-app/features/admin/events/api";
import { parseAdminEventRoute } from "../../src/react-app/features/admin/events/navigation";
import {
  runAdminRequest,
  type AdminRequestState,
} from "../../src/react-app/features/admin/use-admin-request";
import type { AdminEventList } from "../../src/react-app/features/admin/events/api";
import {
  createEventSubmitter,
  toEventForm,
  toVietnamInput,
  parseVietnamInput,
} from "../../src/react-app/features/admin/events/form-model";

const event = {
  id: "evt_test",
  title: "Cloud event",
  slug: "cloud-event",
  description: null,
  location: "Đà Nẵng",
  startTime: Date.UTC(2026, 10, 20, 2, 30, 12, 345),
  endTime: Date.UTC(2026, 10, 20, 4),
  maxCapacity: 30,
  currentRegistrations: 5,
  status: "published" as const,
  createdBy: null,
  createdAt: 1,
  updatedAt: 1,
};
const values = { ...toEventForm(event), status: "draft" };

describe("admin request lifecycle", () => {
  const empty = {
    events: [],
    pagination: { page: 1, limit: 10, total: 0, totalPages: 1 },
  };
  it("publishes loading, exposes errors and accepts an empty result on explicit retry", async () => {
    let fail = true;
    const api = createAdminEventsApi(async () =>
      fail ? Response.json({}, { status: 500 }) : Response.json(empty),
    );
    const states: AdminRequestState<AdminEventList>[] = [];
    const load = (signal: AbortSignal) => api.list(1, "all", signal);
    await runAdminRequest(load, new AbortController().signal, (state) =>
      states.push(state),
    );
    expect(states.map((state) => state.status)).toEqual(["loading", "error"]);
    expect(states[1]).toMatchObject({ error: { status: 500 } });
    fail = false;
    await runAdminRequest(load, new AbortController().signal, (state) =>
      states.push(state),
    );
    expect(states.map((state) => state.status)).toEqual([
      "loading",
      "error",
      "loading",
      "success",
    ]);
    expect(states[3]).toEqual({ status: "success", data: empty });
  });
  it.each([401, 403])(
    "keeps a rejected request at HTTP %i out of success state",
    async (status) => {
      const states: AdminRequestState<AdminEventList>[] = [];
      const api = createAdminEventsApi(async () =>
        Response.json({}, { status }),
      );
      await runAdminRequest(
        (signal) => api.list(1, "all", signal),
        new AbortController().signal,
        (state) => states.push(state),
      );
      expect(states.map((state) => state.status)).toEqual(["loading", "error"]);
      expect(states[1]).toMatchObject({ error: { status } });
    },
  );
  it("ignores a response after navigation cancels the request", async () => {
    let release!: (response: Response) => void;
    const api = createAdminEventsApi(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const controller = new AbortController();
    const states: AdminRequestState<AdminEventList>[] = [];
    const pending = runAdminRequest(
      (signal) => api.list(1, "all", signal),
      controller.signal,
      (state) => states.push(state),
    );
    controller.abort();
    release(Response.json(empty));
    await pending;
    expect(states).toEqual([{ status: "loading" }]);
  });
});

describe("admin event navigation and Vietnam time", () => {
  it.each([
    [
      "/admin/events?page=2&status=draft",
      { kind: "list", page: 2, status: "draft" },
    ],
    ["/admin/events/new", { kind: "create" }],
    ["/admin/events/evt_test", { kind: "detail", id: "evt_test" }],
    ["/admin/events/evt_test/edit", { kind: "edit", id: "evt_test" }],
    [
      "/admin/events/evt_test/registrations?page=3",
      { kind: "registrations", id: "evt_test", page: 3 },
    ],
  ])("protects and restores direct URL %s", (path, expected) => {
    const url = new URL(path, "http://localhost:5173");
    expect(parseAdminEventRoute(url)).toEqual(expected);
    expect(parseAdminRoute(url)).toBe("events");
  });
  it("does not capture public URLs and normalizes malformed queries", () => {
    expect(
      parseAdminEventRoute(new URL("https://example.test/events")),
    ).toBeNull();
    expect(
      parseAdminEventRoute(new URL("https://example.test/admin/events/%ZZ")),
    ).toBeNull();
    expect(
      parseAdminEventRoute(
        new URL("https://example.test/admin/events?page=-1&status=unknown"),
      ),
    ).toEqual({ kind: "list", page: 1, status: "all" });
  });
  it("uses UTC+7 independently of the device timezone and preserves milliseconds", () => {
    expect(toVietnamInput(event.startTime)).toBe("2026-11-20T09:30:12.345");
    expect(parseVietnamInput("2026-11-20T09:30")).toBe(
      Date.UTC(2026, 10, 20, 2, 30),
    );
    expect(parseVietnamInput(toVietnamInput(event.startTime))).toBe(
      event.startTime,
    );
    expect(parseVietnamInput("2026-02-30T09:00")).toBeNaN();
    expect(parseVietnamInput("")).toBeNaN();
  });
});

describe("admin event form and HTTP boundary", () => {
  it("creates without requiring a client slug and sends the optional cover", async () => {
    const api = createAdminEventsApi(async (_path, init) => {
      expect(JSON.parse(String(init?.body))).not.toHaveProperty("slug");
      expect(JSON.parse(String(init?.body))).toHaveProperty(
        "imageUrl",
        "https://example.test/cover.jpg",
      );
      return Response.json(event, { status: 201 });
    });
    expect(
      await createEventSubmitter(api)({
        ...values,
        slug: "",
        imageUrl: "https://example.test/cover.jpg",
      }),
    ).toMatchObject({ status: "success" });
  });
  it.each([
    { ...values, title: "" },
    { ...values, slug: "Bad Slug" },
    { ...values, maxCapacity: "0" },
    { ...values, maxCapacity: "1.5" },
    { ...values, endTime: values.startTime },
    { ...values, startTime: "invalid" },
    { ...values, status: "completed" },
    { ...values, status: "cancelled" },
  ])("validates with shared schemas before making a request", async (input) => {
    let calls = 0;
    const submit = createEventSubmitter(
      createAdminEventsApi(async () => {
        calls++;
        return Response.json(event);
      }),
    );
    expect(await submit(input)).toMatchObject({
      status: "invalid",
      fields: expect.any(Object),
    });
    expect(calls).toBe(0);
  });
  it("sends only supported create fields with cookies and exact millisecond times", async () => {
    const api = createAdminEventsApi(async (path, init) => {
      expect(path).toBe("/api/admin/events");
      expect(init?.method).toBe("POST");
      expect(init && "credentials" in init && init.credentials).toBe("include");
      expect(init?.cache).toBe("no-store");
      expect(JSON.parse(String(init?.body))).toEqual({
        title: "Cloud event",
        slug: "cloud-event",
        description: "",
        location: "Đà Nẵng",
        startTime: event.startTime,
        endTime: event.endTime,
        maxCapacity: 30,
        status: "draft",
      });
      return Response.json(
        { ...event, status: "draft", currentRegistrations: 0 },
        { status: 201 },
      );
    });
    expect(await createEventSubmitter(api)(values)).toMatchObject({
      status: "success",
      event: { status: "draft" },
    });
  });
  it("patches only changed fields and does not alter precise dates or nullable description", async () => {
    let calls = 0;
    const api = createAdminEventsApi(async (_path, init) => {
      calls++;
      expect(init?.method).toBe("PATCH");
      expect(JSON.parse(String(init?.body))).toEqual({
        title: "New event title",
      });
      return Response.json({ ...event, title: "New event title" });
    });
    expect(await createEventSubmitter(api, event)(toEventForm(event))).toEqual({
      status: "unchanged",
    });
    expect(calls).toBe(0);
    expect(
      await createEventSubmitter(
        api,
        event,
      )({ ...toEventForm(event), title: "New event title" }),
    ).toMatchObject({ status: "success" });
  });
  it("prevents reopening terminal events or lowering capacity below current registrations", async () => {
    const api = createAdminEventsApi(async () => {
      throw new Error("No request expected");
    });
    expect(
      await createEventSubmitter(
        api,
        event,
      )({ ...toEventForm(event), maxCapacity: "4" }),
    ).toMatchObject({
      status: "invalid",
      fields: { maxCapacity: expect.any(String) },
    });
    const terminal = { ...event, status: "completed" as const };
    expect(
      await createEventSubmitter(
        api,
        terminal,
      )({ ...toEventForm(terminal), status: "published" }),
    ).toMatchObject({
      status: "invalid",
      fields: { status: expect.any(String) },
    });
  });
  it("holds a submission lock and permits retry only after a failed request", async () => {
    let release!: (value: Response) => void;
    let calls = 0;
    const submit = createEventSubmitter(
      createAdminEventsApi(() => {
        calls++;
        return new Promise<Response>((resolve) => {
          release = resolve;
        });
      }),
    );
    const pending = submit(values);
    expect(await submit(values)).toEqual({ status: "ignored" });
    release(
      Response.json(
        { error: { code: "CONFLICT", message: "Slug đã được sử dụng" } },
        { status: 409 },
      ),
    );
    expect(await pending).toMatchObject({
      status: "error",
      error: { status: 409 },
    });
    const retry = submit(values);
    release(Response.json(event, { status: 201 }));
    expect(await retry).toMatchObject({ status: "success" });
    expect(await submit(values)).toEqual({ status: "ignored" });
    expect(calls).toBe(2);
  });
  it.each([401, 403, 404, 409, 500])(
    "preserves business HTTP %i without exposing server internals",
    async (status) => {
      const api = createAdminEventsApi(async () =>
        Response.json(
          { error: { code: "CONFLICT", message: "Server detail" } },
          { status },
        ),
      );
      await expect(api.list(1, "all")).rejects.toMatchObject({ status });
      if (status === 500)
        await expect(api.list(1, "all")).rejects.not.toHaveProperty(
          "message",
          "Server detail",
        );
    },
  );
  it("handles malformed DTOs, network errors and validation details safely", async () => {
    await expect(
      createAdminEventsApi(async () => Response.json({ items: [] })).list(
        1,
        "all",
      ),
    ).rejects.toBeInstanceOf(AdminEventApiError);
    const failure = createAdminEventsApi(async () => {
      throw new TypeError("private network detail");
    });
    await expect(failure.list(1, "all")).rejects.toMatchObject({ status: 0 });
    const submit = createEventSubmitter(
      createAdminEventsApi(async () =>
        Response.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "Dữ liệu không hợp lệ",
              details: [{ path: "title", message: "Tiêu đề quá ngắn" }],
            },
          },
          { status: 400 },
        ),
      ),
    );
    expect(await submit(values)).toMatchObject({
      status: "error",
      fields: { title: "Tiêu đề quá ngắn" },
    });
  });
});
