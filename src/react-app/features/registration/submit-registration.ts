import { registerEventSchema } from "../../../shared/schemas/registration";
import {
  registerAttendee,
  RegistrationApiError,
  type RegistrationFields,
  type RegistrationReceipt,
} from "./api";

export type RegistrationValues = {
  attendeeName: string;
  attendeeEmail: string;
  attendeePhone: string;
};
export type SubmissionResult =
  | { status: "ignored" }
  | { status: "invalid"; fields: RegistrationFields }
  | { status: "error"; error: RegistrationApiError }
  | { status: "success"; receipt: RegistrationReceipt };

// One instance per mounted form. The synchronous lock also covers repeated
// submit events before React has rendered the disabled submit button.
export function createRegistrationSubmitter() {
  let pending = false;
  let completed = false;
  return async (
    eventId: string,
    values: RegistrationValues,
  ): Promise<SubmissionResult> => {
    if (pending || completed) return { status: "ignored" };
    const parsed = registerEventSchema.safeParse({
      attendeeName: values.attendeeName,
      attendeeEmail: values.attendeeEmail,
      ...(values.attendeePhone.trim()
        ? { attendeePhone: values.attendeePhone }
        : {}),
    });
    if (!parsed.success) {
      const fields: RegistrationFields = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (
          field === "attendeeName" ||
          field === "attendeeEmail" ||
          field === "attendeePhone"
        )
          fields[field] ??= issue.message;
      }
      return { status: "invalid", fields };
    }
    pending = true;
    try {
      const receipt = await registerAttendee(eventId, parsed.data);
      completed = true;
      return { status: "success", receipt };
    } catch (error: unknown) {
      return {
        status: "error",
        error:
          error instanceof RegistrationApiError
            ? error
            : new RegistrationApiError("UNCONFIRMED"),
      };
    } finally {
      pending = false;
    }
  };
}
