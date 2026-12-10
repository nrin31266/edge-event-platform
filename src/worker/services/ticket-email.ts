import type { TicketEmailParams } from "./email";
import {
  formatEventSchedule,
  isDateOnlySchedule,
} from "../../shared/event-schedule";

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ] ?? character,
  );
}

export function renderTicketEmail(params: TicketEmailParams) {
  const url = new URL(params.claimUrl);
  if (!["http:", "https:"].includes(url.protocol))
    throw new Error("Invalid claim URL");
  const format = (time: number) =>
    new Date(time).toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  const dateLabel =
    params.endTime !== undefined &&
    isDateOnlySchedule(params.startTime, params.endTime)
      ? formatEventSchedule(params.startTime, params.endTime)
      : null;
  const startLabel = dateLabel ?? format(params.startTime);
  const endLabel =
    !dateLabel && params.endTime !== undefined ? format(params.endTime) : "";
  const date = endLabel ? `${startLabel} – ${endLabel}` : startLabel;
  const title = escapeHtml(params.eventTitle);
  const name = escapeHtml(params.attendeeName);
  const code = escapeHtml(params.ticketCode);
  const href = escapeHtml(params.claimUrl);
  const location = escapeHtml(params.location ?? "Xem địa điểm trên vé");
  return {
    htmlContent: `<!doctype html>
<html lang="vi" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="format-detection" content="telephone=no,address=no,email=no,date=no">
<title>Vé tham dự · Edge Event</title>
<style>
@font-face {
  font-family: 'Raleway'; font-style: normal; font-display: swap; font-weight: 100 900;
  src: url('${url.origin}/fonts/raleway-vietnamese-wght-normal.woff2') format('woff2');
  unicode-range: U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB;
}
@font-face {
  font-family: 'Raleway'; font-style: normal; font-display: swap; font-weight: 100 900;
  src: url('${url.origin}/fonts/raleway-latin-wght-normal.woff2') format('woff2');
  unicode-range: U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;
}
@media only screen and (max-width:480px) {
  .email-shell { padding:24px 16px !important; }
  .email-hero { padding:28px 24px !important; }
  .email-card { padding:24px !important; }
  .email-heading { font-size:29px !important; }
  .email-event { font-size:21px !important; }
}
a:focus-visible { outline:3px solid #1447e6; outline-offset:4px; }
</style>
<!--[if mso]><style>body,table,td,p,h1,h2,a { font-family:Arial,Helvetica,sans-serif !important; }</style><![endif]-->
</head>
<body style="margin:0;padding:0;background:#fafaf9;color:#0c0a09;font-family:'Raleway',Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">Đăng ký ${title} đã xác nhận. Mở vé ${code} và lưu mã QR của bạn.</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#fafaf9">
<tr><td class="email-shell" align="center" style="padding:36px 16px">
<!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;table-layout:fixed">
<tr><td style="padding:0 8px 24px">
<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
<td align="center" width="40" height="40" bgcolor="#1447e6" style="border-radius:14px" aria-hidden="true">
<table role="presentation" width="22" height="20" cellspacing="0" cellpadding="0" border="0" style="width:22px;table-layout:fixed;border:2px solid #ffffff;border-radius:3px"><tr><td height="4" style="border-bottom:2px solid #ffffff;font-size:0;line-height:0">&nbsp;</td></tr><tr><td align="center" style="color:#ffffff;font-family:Arial,sans-serif;font-size:12px;line-height:10px">&#183; &#183;</td></tr></table>
</td>
<td style="padding-left:12px"><p style="margin:0;font-size:18px;font-weight:600;line-height:1.3;letter-spacing:-0.4px">Edge Event</p><p style="margin:3px 0 0;color:#79716b;font-size:12px;line-height:1.4">Platform</p></td>
</tr></table>
</td></tr>
<tr><td class="email-hero" bgcolor="#f5f5f4" style="padding:32px;border:1px solid #e7e5e4;border-radius:28px;background-image:radial-gradient(circle at 100% 0,transparent 0,transparent 80px,rgba(20,71,230,0.035) 81px,rgba(20,71,230,0.035) 112px,transparent 113px)">
<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td bgcolor="#1447e6" style="padding:5px 11px;border-radius:20px;color:#eff6ff;font-size:11px;font-weight:600;line-height:16px">Đã xác nhận</td></tr></table>
<h1 class="email-heading" style="margin:18px 0 14px;font-size:34px;line-height:1.2;letter-spacing:-1px;font-weight:600">Hẹn gặp bạn<br>tại sự kiện.</h1>
<p style="margin:0;color:#79716b;font-size:14px;line-height:1.8;overflow-wrap:anywhere;word-break:break-word">Chào <strong style="color:#0c0a09;font-weight:600">${name}</strong>,<br>Đây là vé tham dự của bạn.</p>
</td></tr>
<tr><td height="20" style="font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td class="email-card" bgcolor="#ffffff" style="padding:32px;border:1px solid #e7e5e4;border-radius:22px">
<h2 class="email-event" style="margin:0 0 24px;font-size:24px;line-height:1.4;letter-spacing:-0.5px;font-weight:600;overflow-wrap:anywhere;word-break:break-word">${title}</h2>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed">
<tr><td style="padding-bottom:20px">
<p style="margin:0 0 5px;color:#79716b;font-size:12px;line-height:1.6">Thời gian · Giờ Việt Nam (UTC+7)</p>
<p style="margin:0;font-size:14px;line-height:1.7;font-weight:600;font-variant-numeric:tabular-nums">${escapeHtml(startLabel)}</p>
${endLabel ? `<p style="margin:3px 0 0;color:#79716b;font-size:12px;line-height:1.7">Kết thúc ${escapeHtml(endLabel)}</p>` : ""}
</td></tr>
<tr><td style="padding-bottom:24px">
<p style="margin:0 0 5px;color:#79716b;font-size:12px;line-height:1.6">Địa điểm</p>
<p style="margin:0;font-size:14px;line-height:1.7;overflow-wrap:anywhere;word-break:break-word">${location}</p>
</td></tr>
<tr><td style="padding:20px 0 0;border-top:1px solid #e7e5e4">
<p style="margin:0 0 6px;color:#79716b;font-size:12px;line-height:1.6">Mã vé</p>
<p style="margin:0;font-size:20px;line-height:1.4;font-weight:600;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;word-break:break-word">${code}</p>
</td></tr>
</table>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px"><tr><td align="center" bgcolor="#1447e6" style="border:1px solid #1447e6;border-radius:14px;mso-padding-alt:13px 16px"><a href="${href}" style="display:block;padding:13px 16px;color:#eff6ff;font-size:14px;line-height:22px;font-weight:600;text-decoration:none;text-align:center;mso-padding-alt:0">Mở vé &amp; lưu mã QR</a></td></tr></table>
<p style="margin:12px 0 0;color:#79716b;font-size:12px;line-height:1.7;text-align:center">Xuất trình mã QR tại bàn tiếp đón. Không cần đăng nhập.</p>
</td></tr>
<tr><td style="padding:24px 8px 0;color:#79716b">
<p style="margin:0;font-size:12px;line-height:1.8"><strong style="color:#57534e;font-weight:600">Giữ riêng đường dẫn vé.</strong> Không chia sẻ công khai hoặc chuyển tiếp email này.</p>
<p style="margin:16px 0 5px;font-size:11px;line-height:1.8">Nút không mở được? Sao chép đường dẫn này vào trình duyệt:</p>
<p style="margin:0;font-size:11px;line-height:1.8;overflow-wrap:anywhere;word-break:break-all"><a href="${href}" style="color:#79716b;text-decoration:underline;word-break:break-all">${href}</a></p>
<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e7e5e4;font-size:11px;line-height:1.8">Edge Event Platform<br>Bạn nhận email này vì đã đăng ký tham dự sự kiện.</p>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`,
    textContent: `Edge Event — Đăng ký đã xác nhận\n\nChào ${params.attendeeName},\n\n${params.eventTitle}\nThời gian (Việt Nam, UTC+7): ${date}\nĐịa điểm: ${params.location ?? "Xem địa điểm trên vé"}\nMã vé: ${params.ticketCode}\n\nMở vé và lưu mã QR: ${params.claimUrl}\n\nXuất trình QR tại bàn tiếp đón. Không cần đăng nhập. Giữ riêng đường dẫn, không chia sẻ công khai hoặc chuyển tiếp email này. Trạng thái mới nhất hiển thị trên trang vé.`,
  };
}
