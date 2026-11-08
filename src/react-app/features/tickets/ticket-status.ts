import type { TicketClaimData } from "../../../shared/types/api";
export function getTicketStatus(ticket: TicketClaimData) {
  if (ticket.status === "cancelled")
    return {
      label: "Vé đã hủy",
      description: "Vé này không còn hiệu lực để check-in.",
      canUseQr: false,
    };
  if (ticket.status === "checked_in")
    return {
      label: "Đã check-in",
      description:
        "Vé đã được sử dụng. Bạn không thể dùng lại mã QR để check-in lần nữa.",
      canUseQr: false,
    };
  if (ticket.event.deletedAt != null)
    return {
      label: "Sự kiện đã được gỡ",
      description:
        "Thông tin vé được giữ lại để tra cứu. Sự kiện này không còn nhận đăng ký hoặc check-in.",
      canUseQr: false,
    };
  if (ticket.event.status !== "published")
    return {
      label: "Check-in không khả dụng",
      description:
        "Sự kiện hiện không mở check-in. Vui lòng liên hệ ban tổ chức.",
      canUseQr: false,
    };
  return {
    label: "Đã xác nhận",
    description: "Xuất trình mã QR này cho nhân viên tại điểm check-in.",
    canUseQr: true,
  };
}
