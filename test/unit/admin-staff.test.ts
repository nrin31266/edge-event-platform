import { expect, it } from "vitest";
import { parseAdminRoute } from "../../src/react-app/features/admin/access";
import {
  createAdminStaffApi,
  validateStaff,
} from "../../src/react-app/features/admin/staff/api";

const account = {
  id: "staff-a",
  name: "Staff A",
  email: "staff@example.test",
  role: "staff",
  createdAt: "2026-11-07T03:00:00.000Z",
};
const values = {
  name: " Staff A ",
  email: " STAFF@EXAMPLE.TEST ",
  password: "TestOnlyStaff!2026",
};
it("recognizes direct Staff URLs without claiming the scanner or unsupported Staff actions", () => {
  for (const path of ["/admin/staff", "/admin/staff/"])
    expect(parseAdminRoute(new URL(path, "http://localhost:5173"))).toBe(
      "staff",
    );
  for (const path of ["/staff/check-in", "/admin/staff/a/edit", "/events"])
    expect(parseAdminRoute(new URL(path, "http://localhost:5173"))).toBeNull();
});
it("normalizes the shared contract and rejects invalid fields/privilege escalation", () => {
  expect(validateStaff(values)).toMatchObject({
    success: true,
    data: { name: "Staff A", email: "staff@example.test", role: "staff" },
  });
  for (const invalid of [
    { name: "A" },
    { name: "a".repeat(51) },
    { email: "invalid" },
    { password: "short" },
  ])
    expect(validateStaff({ ...values, ...invalid }).success).toBe(false);
  expect(
    validateStaff({ ...values, role: "admin" } as typeof values).success,
  ).toBe(false);
});
it("accepts only direct arrays and a Staff DTO; strips unexpected credential fields", async () => {
  const api = createAdminStaffApi(async () =>
    Response.json([
      { ...account, password: values.password, token: "test-only" },
    ]),
  );
  expect(await api.list()).toEqual([account]);
  for (const invalid of [
    { items: [account] },
    [{ ...account, role: "admin" }],
    [{ ...account, createdAt: 123 }],
  ])
    await expect(
      createAdminStaffApi(async () => Response.json(invalid)).list(),
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE", status: 502 });
});
it.each([400, 401, 403, 409, 500])(
  "never exposes server-echoed passwords in HTTP %s errors",
  async (status) => {
    const code =
      status === 400
        ? "VALIDATION_ERROR"
        : status === 409
          ? "CONFLICT"
          : status === 401
            ? "UNAUTHENTICATED"
            : status === 403
              ? "FORBIDDEN"
              : "INTERNAL_ERROR";
    const api = createAdminStaffApi(async () =>
      Response.json(
        {
          error: {
            code,
            message: values.password,
            details: [{ path: "password", message: values.password }],
          },
        },
        { status },
      ),
    );
    let failure: unknown;
    try {
      await api.create(values);
    } catch (error) {
      failure = error;
    }
    expect(failure).toMatchObject({ status, code });
    expect(JSON.stringify(failure)).not.toContain(values.password);
    expect(String(failure)).not.toContain(values.password);
  },
);
it("preserves network errors and AbortSignal cancellation", async () => {
  await expect(
    createAdminStaffApi(async () => {
      throw new TypeError("offline");
    }).list(),
  ).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  const controller = new AbortController();
  controller.abort();
  const cancelled = new DOMException("Aborted", "AbortError");
  await expect(
    createAdminStaffApi(async () => {
      throw cancelled;
    }).list(controller.signal),
  ).rejects.toBe(cancelled);
});
