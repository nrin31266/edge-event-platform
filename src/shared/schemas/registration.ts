import { z } from "zod";

export const registerEventSchema = z.object({
  attendeeName: z
    .string()
    .trim()
    .min(2, "Họ tên tối thiểu 2 ký tự")
    .max(50, "Họ tên tối đa 50 ký tự"),
  attendeeEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Email không đúng định dạng"),
  attendeePhone: z
    .string()
    .regex(/^[0-9+ ]{8,15}$/, "Số điện thoại không hợp lệ (từ 8 đến 15 ký tự)")
    .optional(),
});

export type RegisterEventInput = z.infer<typeof registerEventSchema>;

export const cancelRegistrationSchema = z.object({
  attendeeEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Email không đúng định dạng"),
  ticketCode: z.string().trim().min(5, "Mã vé không hợp lệ"),
});

export type CancelRegistrationInput = z.infer<typeof cancelRegistrationSchema>;
