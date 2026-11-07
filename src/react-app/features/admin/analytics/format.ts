import { formatEventDate, formatEventTime } from "../../events/format";

const countFormat = new Intl.NumberFormat("vi-VN");
const percentFormat = new Intl.NumberFormat("vi-VN", {
  maximumFractionDigits: 1,
});
export function formatCount(value: number): string {
  return Number.isFinite(value) ? countFormat.format(value) : "—";
}
export function formatPercent(value: number): string {
  return Number.isFinite(value) ? `${percentFormat.format(value)}%` : "—";
}
export function formatAnalyticsSlot(value: number): string {
  return Number.isFinite(new Date(value).getTime())
    ? `${formatEventDate(value)} · ${formatEventTime(value)}`
    : "—";
}
export function scanResultLabel(result: string): string {
  switch (result) {
    case "success":
      return "Thành công";
    case "already_used":
      return "Vé đã sử dụng";
    case "invalid_token":
      return "Mã vé không hợp lệ";
    case "event_mismatch":
      return "Sai sự kiện";
    default:
      return `Kết quả khác (${result})`;
  }
}
