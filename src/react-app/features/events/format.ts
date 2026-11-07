const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export function formatEventDate(timestamp: number): string {
  return dateFormat.format(timestamp);
}
export function formatEventTime(timestamp: number): string {
  return timeFormat.format(timestamp);
}

export function formatEventSchedule(start: number, end: number): string {
  const firstDay = formatEventDate(start);
  const lastDay = formatEventDate(end);
  return `${firstDay} · ${formatEventTime(start)} – ${firstDay === lastDay ? "" : `${lastDay} · `}${formatEventTime(end)}`;
}
