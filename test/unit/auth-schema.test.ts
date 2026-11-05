import { expect, it } from "vitest";
import { createStaffSchema } from "../../src/shared/schemas/auth";

it("normalizes staff name/email before validation without trimming the password", () => {
  expect(
    createStaffSchema.parse({
      name: "  Local Staff  ",
      email: " STAFF@EXAMPLE.COM  ",
      password: "  LocalDemo!2026  ",
    }),
  ).toEqual({
    name: "Local Staff",
    email: "staff@example.com",
    password: "  LocalDemo!2026  ",
    role: "staff",
  });
});

it("rejects a staff name containing only whitespace", () => {
  expect(
    createStaffSchema.safeParse({
      name: "  ",
      email: "staff@example.com",
      password: "LocalDemo!2026",
    }).success,
  ).toBe(false);
});
