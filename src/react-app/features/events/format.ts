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

export function formatRemainingTickets(remaining: number, capacity: number) {
  return `Còn ${remaining.toLocaleString("vi-VN")}/${capacity.toLocaleString("vi-VN")} vé`;
}

export function formatEventSchedule(start: number, end: number): string {
  const firstDay = formatEventDate(start);
  const lastDay = formatEventDate(end);
  const firstTime = formatEventTime(start);
  const lastTime = formatEventTime(end);
  if (firstTime === "00:00" && lastTime === "23:59")
    return firstDay === lastDay ? firstDay : `${firstDay} – ${lastDay}`;
  return `${firstDay} · ${firstTime} – ${firstDay === lastDay ? "" : `${lastDay} · `}${lastTime}`;
}
