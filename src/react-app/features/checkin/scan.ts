import type { CheckinInput } from "../../../shared/schemas/checkin";
import {
  CHECKIN_TOKEN_LENGTH,
  CHECKIN_TOKEN_PATTERN,
} from "../../../shared/schemas/checkin-token";

export function parseScan(event: string, payload: string): CheckinInput | null {
  const eventId = event.trim();
  const rawToken = payload.trim();
  if (!eventId || rawToken.length !== CHECKIN_TOKEN_LENGTH) return null;
  return CHECKIN_TOKEN_PATTERN.test(rawToken) ? { eventId, rawToken } : null;
}

export function cameraErrorMessage(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Trình duyệt chưa cấp quyền camera. Hãy cấp quyền hoặc nhập mã thủ công.";
  if (name === "NotFoundError")
    return "Thiết bị không có camera khả dụng. Bạn có thể nhập mã thủ công.";
  if (error === "Camera not found.")
    return "Không thể truy cập camera. Hãy kiểm tra quyền truy cập, thiết bị hoặc nhập mã thủ công.";
  return "Không thể mở camera. Kiểm tra thiết bị hoặc nhập mã thủ công.";
}
