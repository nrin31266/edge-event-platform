# Demo và kiểm chứng QR Ticket / Check-in

## Phạm vi hiện có

Ứng dụng đã có danh sách/đăng ký sự kiện, receipt lưu link, trang vé QR/hủy vé,
không gian Staff theo phân công và Admin Dashboard/sự kiện/nhân sự/analytics.
[Backend design](../architecture/backend-design.md) sở hữu hợp đồng quyền và audit;
các bước dưới đây là quy trình kiểm chứng, không phải tuyên bố đã kiểm thiết bị.

## Chạy demo local

1. Chuẩn bị biến local, migration, seed và chạy `pnpm dev` theo
   [hướng dẫn phát triển](setup.md#local-demo-accounts).
2. Mở `http://localhost:5173/api/docs`, gọi `POST /api/events/{id}/register`
   với `id = evt_cloud_2026`, tên từ hai ký tự và một email thử nghiệm mới.
   Giữ `claimUrl`, `ticketCode` và `rawToken` trong phiên demo.
3. Mở `claimUrl` trên màn hình để hiển thị vé và QR. Mã QR chỉ chứa token,
   nên hãy giữ link và hình QR riêng tư như vé giấy.
4. Admin vào mục **Nhân sự** của sự kiện để phân công một hoặc nhiều Staff
   (fixture mới có sẵn hai phân công demo). Mở `/staff`, đăng nhập, chọn sự kiện
   được giao rồi **Mở bàn soát vé**; không nhập ID sự kiện. Mở camera và hướng
   vào QR trên màn hình khác.
   Nếu demo trên máy không có camera, mở **Nhập mã thủ công** rồi nhập `rawToken`.
5. Sau khi thấy **Check-in thành công**, chọn **Quét vé tiếp theo** và dùng cùng QR
   đang hiển thị, hoặc nhập lại token. API trả `409 TICKET_ALREADY_USED`.
   Tải lại trang vé để kiểm tra trạng thái **Đã check-in**.
6. Tra cứu D1 local bằng ticket code ở bước 2. Thay `EVT-XXXXX` bằng mã thật.

   ```powershell
   pnpm db:query --command "SELECT r.ticket_code, r.status, r.checked_in_at, l.scan_result, l.staff_id, l.scanned_at FROM registrations r JOIN checkin_logs l ON l.registration_id = r.id WHERE r.ticket_code = 'EVT-XXXXX' ORDER BY l.scanned_at, l.scan_result;"
   ```

   Với hai lần quét như trên, vé có trạng thái `checked_in` và hai dòng
   audit mang kết quả `success` và `already_used`.

## Checklist Android và iOS

Preview là hình vuông, dùng `object-fit: cover` để giữ tỷ lệ hình từ sensor.
Khung quét ở giữa chiếm 2/3 cạnh preview, khớp vùng decode vuông ở giữa sensor.
Thư viện giữ kích thước downscale 400px như mặc định. Scan-line CSS có chu kỳ
2,6 giây, chỉ được render sau khi camera sẵn sàng. Khi nhận mã, scanner đóng
trước bước xác thực. Với `prefers-reduced-motion`, scan-line được ẩn.
Ở màn hình ngang thấp, camera và các nút nằm cạnh nhau.

QR trên vé giữ ảnh đen/trắng, quiet zone bốn module và ảnh PNG vuông tối thiểu
768px. Kích thước hiển thị giới hạn 288px, co theo chiều rộng khung chứa và giữ
tỷ lệ 1:1. Giao diện và ảnh tải về dùng cùng PNG.

- Trên điện thoại, mở một origin HTTPS đã được nhóm cho phép sử dụng. Nếu dùng
  HTTPS để chuyển tiếp máy dev, cấu hình `APP_URL` và `BETTER_AUTH_URL` đúng
  origin HTTPS và dùng dữ liệu demo. `http://localhost` chỉ phù hợp khi trình
  duyệt chạy trên cùng thiết bị với server. HTTP qua IP LAN thường không cấp camera.
- [ ] Chạy trên Chrome Android và Safari iOS. Ghi lại phiên bản hệ điều hành,
  trình duyệt và kết quả từng bước cho mỗi thiết bị.
- [ ] Mở camera, cấp quyền và xác nhận ưu tiên camera sau. Thử lại với quyền
  bị từ chối và kiểm tra hướng dẫn chuyển sang nhập tay.
- [ ] Để camera đọc khung trống hoặc QR bị mờ trước khi đưa QR hợp lệ vào khung.
  Preview tiếp tục hoạt động và vẫn đọc được QR hợp lệ.
- [ ] Đóng camera khi đang chờ cấp quyền và khi đang preview. Mở lại, chuyển
  ứng dụng rồi quay về. Xác nhận camera được nhả sau khi đóng và đọc được mã
  sau khi mở lại.
- [ ] Thử QR lạ và xác nhận trình duyệt không gọi API check-in. Giữ nguyên QR
  hợp lệ trước camera và kiểm tra chỉ có một POST trong lượt mở đó. Chủ động
  quét lại rồi kiểm tra phản hồi `409 TICKET_ALREADY_USED`.
- [ ] Kiểm tra 320px, 390px, 768px, 1280px và xoay ngang. Xác nhận preview vuông,
  không tràn ngang, các nút camera còn nhìn thấy và phần nhập tay có thể mở bằng
  bàn phím. Kiểm tra với bàn phím ảo và safe-area của thiết bị.
- [ ] Bật chế độ giảm chuyển động và dark mode. Xác nhận scan-line không chạy
  khi giảm chuyển động, màu phản hồi vẫn rõ, QR vẫn đen trên nền trắng.
- [ ] Thử **Thử lại camera** và **Nhập mã thủ công** khi camera không mở được.
  Nếu thư viện chỉ báo không thể truy cập camera, kiểm tra cả quyền trình duyệt
  lẫn thiết bị đang bị ứng dụng khác sử dụng.

## Checklist D1 production

- [ ] Dùng Worker production qua HTTPS đã được nhóm phê duyệt. Xác nhận binding
  trỏ tới `edge-event-platform-production`. Dùng hai phiên Staff thử nghiệm và
  dữ liệu demo riêng.
- [ ] Phát hành một vé mới ở event `published`. Gửi song song hai POST
  `/api/check-in` cho cùng token và event từ hai phiên. Kỳ vọng một
  `200` và một `409 TICKET_ALREADY_USED`.
- [ ] Đọc D1 production theo mã vé. Kỳ vọng một vé `checked_in`, một log
  `success`, một log `already_used` và ID nhân viên ở log thành công khớp
  `checked_in_by` của vé.
- [ ] Thử token sai định dạng, sai event và thiếu phiên. Kiểm tra mã lỗi
  tương ứng và xác nhận các request bị từ chối không đổi trạng thái vé.
  Kiểm tra logs/traces và lưu bằng chứng đã che token, link claim và cookie.

## Kiểm thử tự động

- `pnpm test:integration` chạy lifecycle và concurrency trên D1 local qua
  Workers Vitest. Bài test gửi hai request song song, kiểm tra đúng một
  `200`, một `409` và audit tương ứng. Trigger thử nghiệm làm lỗi INSERT
  success log để kiểm tra rollback. D1 local kiểm tra logic và giao dịch.
  Độ trễ, tải nhiều cổng và hành vi triển khai trên D1 từ xa cần phép đo riêng.
- Kiểm thử phân công kiểm tra nhiều Staff/event, nhiều event/Staff, gỡ một cặp,
  không lộ PII, thu hồi ngay trước atomic write và Admin bypass. Thiếu phiên
  trả 401; Staff gọi API Admin hoặc check-in event không được giao trả 403.

## Kiến trúc và điểm cần nhóm xác nhận

[Backend design](../architecture/backend-design.md#46-endpoint-soát-vé-và-audit-nguyên-tử)
sở hữu quy tắc API, lifecycle và audit. Cloudflare Worker nhận request, kiểm tra
phiên, băm token bằng Web Crypto và gọi D1 qua binding. D1 quyết định lượt quét
thắng bằng điều kiện trong UPDATE, đồng thời lưu lịch sử thành công trong cùng
batch. Nhờ vậy nhiều Worker phục vụ nhiều cổng vẫn chia sẻ cùng trạng thái vé.
Xem [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)
và [phân tích điện toán đám mây](../architecture/cloud-computing.md).

Check-in hiện theo trạng thái `published`. Mốc giờ bắt đầu và kết thúc chưa
tự mở hoặc đóng check-in. Staff phải có phân công hiện tại; Admin được bypass.
Đăng ký mới đóng khi hết endTime, độc lập với chính sách giờ soát vé này.

Link claim hiện là bearer link. Ai có link hoặc ảnh QR có thể sao chép token,
và lượt quét hợp lệ đầu tiên sẽ dùng vé. Cache và referrer đã được hạn chế, còn
link vẫn có thể xuất hiện trong lịch sử trình duyệt. Cấp lại hoặc xoay token là
phần cần thống nhất cùng Member 2. Khi Member 4 dùng audit cho báo cáo, các lượt
sai định dạng, thiếu phiên hoặc trỏ đến event không tồn tại không có audit row.
