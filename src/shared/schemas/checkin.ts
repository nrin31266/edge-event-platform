import { z } from "zod";
import { CHECKIN_TOKEN_LENGTH, CHECKIN_TOKEN_PATTERN } from "./checkin-token";

export const checkinSchema = z.object({
  rawToken: z
    .string()
    .length(CHECKIN_TOKEN_LENGTH, "Mã QR của vé phải có đúng 40 ký tự")
    .regex(CHECKIN_TOKEN_PATTERN, "Mã QR không đúng định dạng vé sự kiện"),
  eventId: z.string().min(1, "eventId không được để trống"),
});

export type CheckinInput = z.infer<typeof checkinSchema>;
