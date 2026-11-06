import { z } from "zod";
import type { RegisterEventInput } from "../../../shared/schemas/registration";
import {
  API_ERROR_CODES,
  type ApiErrorCode,
  type RegistrationData,
} from "../../../shared/types/api";

export type RegistrationReceipt = Omit<RegistrationData, "rawToken">;
export type RegistrationFields = Partial<
  Record<keyof RegisterEventInput, string>
>;
type ErrorCode = ApiErrorCode | "NETWORK_ERROR" | "UNCONFIRMED";

// Strip the separate rawToken field immediately. The receipt stays in component memory.
const receiptSchema: z.ZodType<RegistrationReceipt> = z
  .object({
    registrationId: z.string().min(1),
    ticketCode: z.string().min(1),
    claimUrl: z.string(),
    attendeeName: z.string().min(1),
    attendeeEmail: z.string().email(),
    eventTitle: z.string().min(1),
    startTime: z
      .number()
      .int()
      .refine((value) => !Number.isNaN(new Date(value).getTime())),
  })
  .refine((receipt) => {
    try {
      const url = new URL(receipt.claimUrl);
      return (
        (url.protocol === "https:" || url.protocol === "http:") &&
        !url.username &&
        !url.password &&
        url.pathname === `/ticket/${encodeURIComponent(receipt.ticketCode)}` &&
        !!url.searchParams.get("token")
      );
    } catch {
      return false;
    }
  });
const errorSchema = z.object({
  error: z.object({
    code: z.enum(API_ERROR_CODES),
    message: z.string(),
    details: z
      .array(z.object({ path: z.string(), message: z.string() }))
      .optional(),
  }),
});

export class RegistrationApiError extends Error {
  readonly blocked: boolean;
  constructor(
    readonly code: ErrorCode,
    readonly fields: RegistrationFields = {},
  ) {
    const messages: Partial<Record<ErrorCode, string>> = {
      REGISTRATION_EXISTS:
        "Email này đã đăng ký sự kiện. Hãy kiểm tra link vé đã lưu; không cần đăng ký lại.",
      EVENT_FULL: "Sự kiện vừa hết chỗ. Hiện không thể nhận thêm đăng ký.",
      EVENT_NOT_OPEN: "Sự kiện chưa mở đăng ký hoặc đã kết thúc.",
      NOT_FOUND: "Sự kiện không còn tồn tại hoặc không khả dụng.",
      VALIDATION_ERROR: "Vui lòng kiểm tra lại thông tin bên dưới.",
      NETWORK_ERROR:
        "Kết nối bị gián đoạn nên chưa thể xác nhận kết quả. Đăng ký có thể đã được ghi nhận; đừng gửi lại liên tục.",
      UNCONFIRMED:
        "Chưa thể xác nhận kết quả từ máy chủ. Đăng ký có thể đã được ghi nhận; đừng gửi lại liên tục.",
    };
    super(
      messages[code] ??
        "Máy chủ chưa thể hoàn tất yêu cầu. Vui lòng thử lại sau; nếu đã có vé, hãy giữ link vé đã lưu.",
    );
    this.blocked =
      code === "EVENT_FULL" ||
      code === "EVENT_NOT_OPEN" ||
      code === "NOT_FOUND";
  }
}

export async function registerAttendee(
  eventId: string,
  input: RegisterEventInput,
): Promise<RegistrationReceipt> {
  let response: Response;
  try {
    response = await fetch(
      `/api/events/${encodeURIComponent(eventId)}/register`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(input),
      },
    );
  } catch {
    throw new RegistrationApiError("NETWORK_ERROR");
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new RegistrationApiError("UNCONFIRMED");
  }
  if (response.status === 201) {
    const parsed = receiptSchema.safeParse(body);
    if (!parsed.success) throw new RegistrationApiError("UNCONFIRMED");
    return parsed.data;
  }
  if (response.ok) throw new RegistrationApiError("UNCONFIRMED");
  const parsed = errorSchema.safeParse(body);
  if (!parsed.success) throw new RegistrationApiError("UNCONFIRMED");
  const { code, details } = parsed.data.error;
  const fields: RegistrationFields = {};
  if (code === "VALIDATION_ERROR") {
    for (const { path, message } of details ?? []) {
      if (
        path === "attendeeName" ||
        path === "attendeeEmail" ||
        path === "attendeePhone"
      )
        fields[path] ??= message;
    }
  }
  if (code === "REGISTRATION_EXISTS")
    fields.attendeeEmail = "Email này đã có vé đăng ký cho sự kiện.";
  throw new RegistrationApiError(code, fields);
}
