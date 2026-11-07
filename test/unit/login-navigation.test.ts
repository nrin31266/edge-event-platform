import { expect, it } from "vitest";
import {
  loginHref,
  roleDestination,
} from "../../src/react-app/features/admin/login-navigation";

it("uses one login and preserves an authorized internal destination by role", () => {
  expect(loginHref("/staff/events/evt_a/check-in")).toBe(
    "/login?next=%2Fstaff%2Fevents%2Fevt_a%2Fcheck-in",
  );
  expect(roleDestination("admin", null)).toBe("/admin");
  expect(roleDestination("staff", null)).toBe("/staff");
  expect(roleDestination("staff", "/admin/events/new")).toBe("/staff");
  expect(roleDestination("staff", "/staff/events/evt_a/check-in")).toBe(
    "/staff/events/evt_a/check-in",
  );
  expect(
    roleDestination("admin", "/admin/events/evt_a/registrations?page=2"),
  ).toBe("/admin/events/evt_a/registrations?page=2");
});
it.each([
  "https://evil.test",
  "//evil.test",
  "/\\evil.test",
  "/login?next=/login",
  "/admin/login",
  "/ticket/EVT-X?token=private",
  "/admin/unknown",
])("rejects unsafe or unsupported login destinations: %s", (next) => {
  expect(roleDestination("admin", next)).toBe("/admin");
  expect(roleDestination("staff", next)).toBe("/staff");
});
