import { z } from "zod";

export const checkinSchema = z.object({
  rawToken: z
    .string()
    .startsWith(
      "tkn_",
      "Mã QR không đúng định dạng vé sự kiện (phải bắt đầu bằng 'tkn_')",
    ),
  eventId: z.string().min(1, "eventId không được để trống"),
});

export type CheckinInput = z.infer<typeof checkinSchema>;
