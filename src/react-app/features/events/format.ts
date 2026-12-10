export {
  formatEventDate,
  formatEventTime,
  formatEventSchedule,
} from "../../../shared/event-schedule";

export function formatRemainingTickets(remaining: number, capacity: number) {
  return `Còn ${remaining.toLocaleString("vi-VN")}/${capacity.toLocaleString("vi-VN")} vé`;
}
