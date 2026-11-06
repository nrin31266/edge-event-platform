import type { CheckinInput } from "../../../shared/schemas/checkin";

const issuedToken =
  /^tkn_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function parseScan(event: string, payload: string): CheckinInput | null {
  const eventId = event.trim();
  const rawToken = payload.trim();
  return eventId && issuedToken.test(rawToken) ? { eventId, rawToken } : null;
}

export function oncePerScan(submit: (payload: string) => void) {
  let detected = false;
  return (payload: string) => {
    if (detected) return;
    detected = true;
    submit(payload);
  };
}

export function cameraErrorMessage(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Trình duyệt chưa cấp quyền camera. Hãy cấp quyền hoặc nhập mã thủ công.";
  if (name === "NotFoundError" || error === "Camera not found.")
    return "Thiết bị không có camera khả dụng. Bạn có thể nhập mã thủ công.";
  return "Không thể mở camera. Kiểm tra thiết bị hoặc nhập mã thủ công.";
}
