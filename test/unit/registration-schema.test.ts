import { describe, expect, it } from "vitest";
import {
  cancelRegistrationSchema,
  registerEventSchema,
} from "../../src/shared/schemas/registration";

describe("registration input normalization", () => {
  it.each(["  ", " A "])(
    "rejects names shorter than two characters after trimming: %j",
    (attendeeName) => {
      expect(
        registerEventSchema.safeParse({
          attendeeName,
          attendeeEmail: "attendee@example.test",
        }).success,
      ).toBe(false);
    },
  );

  it("normalizes the name and email before validation", () => {
    expect(
      registerEventSchema.parse({
        attendeeName: "  Nguyen Van A  ",
        attendeeEmail: "  ATTENDEE@EXAMPLE.TEST  ",
      }),
    ).toEqual({
      attendeeName: "Nguyen Van A",
      attendeeEmail: "attendee@example.test",
    });
  });

  it("normalizes cancellation credentials before validation", () => {
    expect(
      cancelRegistrationSchema.parse({
        attendeeEmail: "  ATTENDEE@EXAMPLE.TEST  ",
        ticketCode: "  EVT-ABCDE  ",
      }),
    ).toEqual({
      attendeeEmail: "attendee@example.test",
      ticketCode: "EVT-ABCDE",
    });
    expect(
      cancelRegistrationSchema.safeParse({
        attendeeEmail: "attendee@example.test",
        ticketCode: "     ",
      }).success,
    ).toBe(false);
  });
});
