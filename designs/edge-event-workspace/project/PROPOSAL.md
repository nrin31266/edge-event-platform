# Edge Event — đề xuất hoàn thiện trải nghiệm và vận hành

Ngày: 08/11/2026 (giờ Việt Nam). Trạng thái: đã được người dùng duyệt để triển khai ngày 08/11/2026; xem kế hoạch và bằng chứng nghiệm thu trong docs/superpowers/.

## Những gì đã đối chiếu

Đọc ghi chú re-review đính kèm, HEAD `23c2505`, tài liệu chủ quản, schema,
các route Worker và các client/trang liên quan. Workspace ban đầu sạch.
Kết quả check/CI trong ghi chú cũ là bằng chứng của đợt review trước, không phải kết quả của đợt này.

| Phần            | Hiện có trong mã                                         | Việc cần hoàn thiện                                                                                 |
| --------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Public          | Danh sách, chi tiết, phân trang                          | Tìm/lọc trên toàn bộ dữ liệu, thứ tự hữu ích, hình ảnh tùy chọn, trạng thái hết hạn                 |
| Đăng ký         | Form, chống gửi trùng, receipt, lưu/mở link vé           | Sắp lại bố cục; giữ cảnh báo khi chưa lưu link và khi kết quả ghi chưa xác định                     |
| Vé              | Claim riêng, QR cục bộ, tải PNG, refresh                 | Hủy vé có xác nhận; QR biến mất khi vé không còn hiệu lực                                           |
| Admin           | Auth, CRUD sự kiện, danh sách người đăng ký              | Dashboard thật; không gian sự kiện; làm mới/reset bộ lọc; lịch qua ngày                             |
| Analytics       | API và UI đã có sáu metric, series 15 phút, kết quả quét | Đưa vào ngữ cảnh sự kiện, thời điểm tải thành công; bổ sung fixture cancelled/qua ngày/series trống |
| Nhân sự         | Admin liệt kê/tạo tài khoản Staff                        | Phân công nhiều–nhiều theo sự kiện; không nhầm tạo tài khoản với cấp quyền sự kiện                  |
| Scanner         | Đăng nhập, camera/nhập token, atomic check-in            | Bỏ nhập ID sự kiện; chọn từ phân công; shell Staff; mất quyền/hết phiên/kết quả chưa xác định       |
| API hủy đăng ký | `POST /api/events/:id/cancel-registration`               | Hiện chưa có UI tiêu thụ                                                                            |
| Slug            | Frontend bắt nhập; backend nhận slug bắt buộc            | Backend tự sinh khi thiếu; UI không bắt nhập; đổi tên giữ link                                      |
| Ảnh             | Chưa có field trong event/schema/DTO                     | Một URL ảnh bìa HTTPS tùy chọn, nullable; không cần R2                                              |

Các API nghiệp vụ khác đã có consumer: Public events/detail, register, ticket claim,
check-in, tám thao tác Admin event/analytics/Staff và auth. Health, OpenAPI và
bootstrap là API vận hành, không cần ép thành màn tính năng người dùng.
Tài liệu requirements có câu “product screens remain planned” đã lạc hậu so với mã;
cần sửa tài liệu khi triển khai, không dùng câu đó để kết luận UI chưa tồn tại.

## Hướng thiết kế

Chọn không gian làm việc theo vai trò. Hai phương án đã cân nhắc: chỉ đổi CSS
(không giải quyết luồng cụt), hoặc mở rộng thành hệ thống vận hành lớn
(nhiều subsystem chưa cần cho bài toán hiện tại).

Giữ nền tảng Raleway Variable / Stone / Blue / shadcn. Vòng chỉnh thứ hai theo phản hồi
người dùng bỏ khẩu hiệu lớn ở trang vận hành, giảm khoảng trống, dùng bảng và hành động
có ngữ cảnh. Tiêu đề trang vận hành 30px; tiêu đề nội dung 18–24px; nội dung 14–16px;
nhãn phụ 12–13px; nút 44–48px. Dùng semantic tokens của ứng dụng khi triển khai.
Canvas dùng giá trị màu trực tiếp để chỉnh từng phần; không mang hardcode đó vào React.

`ui-ux-pro-max` được tải từ bản gốc NextLevelBuilder vào `/tmp`, revision
`0da327f37b436c173ce51177678b65ca92e6f3f7`, không cài thêm dependency hoặc skill vào repo.
Đã chạy design-system search và truy vấn stack shadcn. Match phong cách công cụ
vận hành và semantic table được dùng; gợi ý hero/landing không phù hợp Dashboard nên
không áp dụng. Raleway và theme hiện tại có ưu tiên hơn font/palette gợi ý của công cụ.

### Public và vé

`/events` → chi tiết → đăng ký → receipt → mở/lưu vé riêng. Dùng React Router cho điều hướng nội bộ và GET filters; giữ
query để F5, Back/Forward, mở tab mới hoạt động. Receipt không tự điều hướng đi trước
khi người dùng có cơ hội lưu link. Không khẳng định email đã gửi khi API không trả bằng chứng.
URL vé/token không lưu vào browser storage, log hoặc analytics; không dùng QR service bên ngoài.

Tìm tên/địa điểm và lọc thời gian ở server, reset về trang 1 khi thay bộ lọc.
Đặt lịch và địa điểm trước mô tả dài; ghi cả hai ngày với sự kiện qua đêm.
Ảnh thiếu/lỗi dùng thiết kế lịch/typography thay thế, giữ sẵn tỉ lệ để tránh nhảy bố cục.
Hủy vé trong trang claim: xác nhận hậu quả, gọi API, tải lại trạng thái server;
không kết luận hủy thành công nếu mất phản hồi. Vé đã check-in không được hủy.

### Admin

`/admin`: số sự kiện theo trạng thái, đăng ký còn hiệu lực, người đã check-in,
số Staff, sự kiện gần nhất và bản nháp cần chuẩn bị. Số tổng lấy từ server trên
toàn bộ dữ liệu, không cộng riêng trang hiện tại và không fan-out gọi analytics mỗi sự kiện.
Không tạo xu hướng doanh thu, phần trăm tăng trưởng hoặc realtime khi chưa có dữ liệu.

`/admin/events`: tìm/lọc/phân trang/reset, dữ liệu rỗng có đường phục hồi.
Không gian `/admin/events/:id` giữ header tên/lịch/địa điểm, link public/scanner,
các mục Thông tin, Người đăng ký, Thống kê, Nhân sự. URL của mục được chọn có thể
reload/share. Giữ các URL registrations/analytics cũ qua adapter/redirect có kiểm tra query.

Form tạo chỉ nhập tên, mô tả, địa điểm, hai mốc thời gian, sức chứa và URL ảnh tùy chọn.
Tạo luôn bản nháp; công bố là thao tác rõ ràng sau khi lưu. Giữ dirty warning,
quyền mutation và cơ chế không làm mất form khi refresh phiên bị 503.
Khi hủy/kết thúc sự kiện phải xác nhận bằng tên; thông báo trạng thái cuối không mở lại được.

### Staff — yêu cầu đã được người dùng xác nhận

Quan hệ **nhiều–nhiều**: một sự kiện có nhiều Staff, một Staff có nhiều sự kiện.
Tạo tài khoản Staff không tự cấp quyền cho mọi sự kiện. Admin thêm/gỡ từng người trong
mục Nhân sự; thêm một người không thay thế người khác; gỡ một người không tác động
phân công khác và không xóa lịch sử check-in.

`/staff` hoặc `/staff/events` → danh sách sự kiện được giao → `/staff/events/:id/check-in`.
Giữ `/staff/check-in` làm lối vào tương thích, chuyển về picker; không nhận ID gõ tay.
Trang scanner giữ lịch/địa điểm và người đang vận hành, camera/nhập mã, kết quả lớn dễ đọc.
Chưa được giao: chỉ dẫn liên hệ Admin và tải lại. Staff bị từ chối Admin có link về
không gian Staff. Sau login giữ đích nội bộ đã kiểm tra, không chấp nhận open redirect.

Phân biệt success, đã dùng, sai sự kiện, không hợp lệ, đã hủy, sự kiện không mở,
phiên hết hạn, quyền bị gỡ, camera lỗi và **chưa xác định kết quả** do network/5xx/malformed response.
Không dùng “Chưa check-in” để khẳng định mọi lỗi đều chưa ghi. Không tự replay POST.
Khi mất quyền/đổi sự kiện/ẩn trang/logout: ngừng camera; bỏ kết quả của request cũ;
không để response của sự kiện trước thay kết quả sự kiện đang chọn.

## Hợp đồng backend đề xuất

| Thay đổi                                      | Quy tắc                                                                                                                                                                                                                                                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST Admin event                              | `slug` không bắt buộc. Backend sinh từ tên đã trim, bỏ dấu tiếng Việt và xử lý đ/Đ; tên không có chữ Latin dùng `su-kien`; thêm hậu tố ngẫu nhiên. UNIQUE vẫn là trọng tài, retry hữu hạn chỉ với slug tự sinh. Slug cũ và slug explicit của client cũ tiếp tục được tôn trọng; explicit trùng trả 409. |
| PATCH Admin event                             | Đổi title không đổi slug. Không tự đổi link đã chia sẻ. UI bỏ field slug mặc định; hợp đồng PATCH slug explicit hiện tại vẫn giữ để tương thích.                                                                                                                                                        |
| `imageUrl`                                    | Tùy chọn khi tạo; `null` để xóa khi sửa; HTTPS, tối đa 2048 ký tự, không username/password trong URL. Server lưu URL, không fetch/proxy ảnh; browser dùng `no-referrer` và fallback. Trang claim không tải ảnh bên ngoài để giữ bề mặt riêng tư nhỏ.                                                    |
| GET `/api/admin/dashboard`                    | Admin-only; tổng counts toàn bộ dataset, breakdown trạng thái, danh sách sự kiện cần chuẩn bị có giới hạn và thời điểm tạo response. Định nghĩa đăng ký active = confirmed + checked_in; chỉ checked_in tính là đã đến. Không join làm nhân bản số đếm.                                                 |
| GET `/api/admin/events/:id/staff`             | Admin-only; danh sách Staff được giao, không có credential/session/token.                                                                                                                                                                                                                               |
| POST `/api/admin/events/:id/staff`            | `{staffId}`; kiểm tra event tồn tại, tài khoản thực sự là Staff. 201 nếu mới, 200 nếu đã có; thao tác idempotent theo cặp. Không nhận assignedBy từ client.                                                                                                                                             |
| DELETE `/api/admin/events/:id/staff/:staffId` | Admin-only, gỡ riêng một cặp; 204 nếu cặp đã vắng. Không xóa người dùng hoặc audit.                                                                                                                                                                                                                     |
| GET `/api/staff/events`                       | Auth Staff/Admin; Staff chỉ thấy published event được giao. Admin thấy các published event có thể vận hành. Có search/pagination và chỉ số đăng ký/check-in cần thiết. Không trả PII người tham dự, danh sách tài khoản hoặc analytics Admin.                                                           |
| GET `/api/staff/events/:id`                   | Kiểm tra cùng quyền; trả tên/lịch/địa điểm/status và summary nhỏ. Sự kiện không published không cho mở scanner. Không dựa vào dữ liệu public để suy ra quyền.                                                                                                                                           |
| POST `/api/check-in`                          | Giữ DTO rawToken + eventId. Staff phải có assignment hiện tại; Admin được bypass assignment. Kiểm tra trước khi tra vé và lặp điều kiện quyền ngay trong UPDATE ghi check-in để không có lỗ hổng gỡ quyền giữa kiểm tra và ghi. Giữ atomic update + success audit trong D1 batch.                       |
| GET events / Admin events / registrations     | Thêm `q` có giới hạn và enum filter; phân trang trên kết quả lọc ở server. Query parameter không hợp lệ trả 400. Bind tham số; escape ký tự LIKE để tìm literal, không nối SQL từ input. Giữ mặc định/tương thích cho client cũ.                                                                        |
| Đăng ký sự kiện hết giờ                       | Chặn đăng ký mới khi `endTime <= now` ngay trong conditional write; trả EVENT_NOT_OPEN. Check-in vẫn dựa published + assignment như hiện tại, không áp đặt cửa sổ giờ quét mới. UI phân biệt published với đang diễn ra.                                                                                |
| Hủy vé                                        | Dùng API hiện có sau khi claim đã xác thực, gửi email/mã vé đúng contract hiện tại. Không mở API Admin cancellation mới hoặc cơ chế tìm vé công khai bằng email. Thay cách chứng minh quyền hủy thành rawToken là thay đổi bảo mật riêng nếu được yêu cầu.                                              |

Thay đổi quyền Staff là thay đổi hành vi chủ ý: Staff cũ chưa có assignment sẽ bị từ chối.
Không tự tạo quyền toàn cục để lách chuyển đổi. Cần Admin phân công trước khi dùng;
fixture local/test được cập nhật, không reset DB của người dùng hoặc áp migration remote.

### Dữ liệu và nơi thay đổi phải đi tới

- Thêm `events.image_url` nullable bằng migration additive; dữ liệu cũ giữ nguyên và trả null.
- Thêm `event_staff` với khóa duy nhất `(event_id, staff_id)`, index `(staff_id, event_id)`,
  assignedBy nullable và assignedAt milliseconds; foreign keys rõ ràng. Không tạo một `staffId` đơn trên events.
- Shared schema/DTO, Worker routes/middleware, OpenAPI, Drizzle/migration, mọi frontend parser/client,
  form-model, navigation, các trang và fixture liên quan phải thay cùng nhau.
- Owner cần cập nhật khi triển khai: product requirements (phần phạm vi được chấp nhận),
  architecture overview, backend design, database schema, testing strategy và demo/setup nếu lệnh thay đổi.
- Giữ Workers/Hono/React/Vite/Tailwind/shadcn/pnpm/D1/Drizzle; không thêm router, state framework,
  TanStack Table hay dependency khác chỉ để làm lại layout hiện tại.

## Các phần triển khai để review được

Phạm vi này đã được duyệt; kế hoạch thực thi tại docs/superpowers/plans/2026-11-08-event-workspaces.md. Mỗi phần có spec,
kiểm thử và diff riêng; không gom thành một đợt thay đổi không thể review.

1. **Hợp đồng sự kiện và Public/vé:** slug tự sinh, ảnh nullable, search/time filters,
   UI public/registration/ticket, hủy vé, lịch qua ngày và chặn đăng ký sau khi hết giờ.
2. **Phân công và Staff:** migration nhiều–nhiều, Admin assignment APIs/UI, Staff read APIs,
   enforcement check-in, auth lifecycle, selector/scanner và điều hướng phục hồi.
3. **Admin workspace và Dashboard:** aggregation endpoint, overview thật, các mục sự kiện,
   bộ lọc người đăng ký, refresh/freshness và bố cục analytics/staff management.
4. **Nghiệm thu tích hợp:** quy trình đầy đủ trên local, mobile/desktop/keyboard, âm bản quyền,
   cập nhật docs và chạy gate. Chỉ kết luận phần thực sự có bằng chứng đã chạy.

Ưu tiên an toàn: không mở UI Staff mới trước khi backend giới hạn assignment được triển khai;
không deploy partial migration/consumer. Không xóa hay mở lại sự kiện đã hoàn tất/hủy.

## Bằng chứng cần có trước khi kết luận ứng dụng hoàn thiện

- Slug: tiếng Việt/đ/Đ, khoảng trắng, tên không Latin, tên trùng, unique conflict đồng thời,
  create không slug, explicit slug legacy, rename giữ nguyên slug, lỗi DB không bị đổi thành conflict giả.
- Ảnh: HTTPS hợp lệ, scheme/credential URL bị từ chối, null/xóa, dữ liệu cũ, ảnh lỗi/fallback,
  DTO Public/Admin và no-referrer. Migration áp trên DB cũ giữ dữ liệu.
- Assignment: nhiều Staff cùng event, cùng Staff nhiều event, duplicate add, remove một người,
  nonstaff/unknown IDs, Staff không đọc Admin, không đọc event không được giao,
  bị gỡ quyền khi scanner mở, revoked session, Admin bypass, không lộ PII/token.
- Check-in: success, duplicate và concurrency, event mismatch, cancelled, malformed token,
  atomic success log, quyền thu hồi trước write, response đến trễ khi chuyển event,
  lỗi mạng sau ghi không khẳng định “chưa check-in”.
- Dashboard/search: empty/zero, totals vượt một trang, cancelled không nằm active registration,
  không nhân counts bởi join, LIKE literals, filter invalid, out-of-range và reset.
- Giữ các regression về same-Admin 503, pending save, dirty form, đổi danh tính,
  hết phiên, logout và BFCache. Không thay auth guard chỉ để dùng chung shell.
- Chạy các test unit/integration/React liên quan, `pnpm exec tsc -p test/tsconfig.json --noEmit`,
  rồi `pnpm check` sau thay đổi ứng dụng. Nếu binding thay đổi mới chạy `pnpm cf-typegen`;
  schema DB đơn thuần không cần sửa binding hay generated type.
- Browser local: luồng Admin tạo→phân công nhiều người→công bố; attendee đăng ký→lưu/mở vé;
  Staff chọn→scan→duplicate; attendee hủy vé khác; Admin kiểm tổng đúng; kiểm 390/768/1440px,
  zoom 200%, Tab/focus, camera denied, loading/empty/401/403/404/5xx/offline.
  Không dùng D1 reset, email thật hoặc tài nguyên remote để tạo bằng chứng UI.
- Camera/QR trên thiết bị thật, email provider, staging/production và load test chỉ báo
  đã kiểm nếu có lượt nghiệm thu thực. Browser giả lập không chứng minh camera thật.

## Canvas và giới hạn bằng chứng hiện tại

11 artboard trong một canvas, có prototype links, tab Nhân sự/Người đăng ký/Thống kê,
thử gỡ/thêm phân công, trạng thái scanner qua Tweaks, form demo→receipt→vé→hủy vé.
Những tương tác này không gọi API thật. Không nhập thông tin cá nhân hoặc mật khẩu thật vào canvas.
Ngày/tên chưa có dùng placeholder; không bịa số liệu vận hành. Dashboard dùng pristine seed;
tab analytics dùng fixture Cloud Attendance riêng; hàng nhân viên thứ hai là placeholder
minh họa nhiều Staff, không phải tài khoản đã tồn tại.

Đã chạy `artifact.mjs check`: 11 board, 0 vấn đề cấu trúc. Đã xem trực tiếp Dashboard,
màn phân công và scanner mobile trong trình duyệt. Tương tác gỡ một Staff giữ người
còn lại, thêm lại khôi phục danh sách hai người trong prototype. Scanner mobile hiển thị
trong khung 390×844; chưa thử camera thật. Chưa kiểm trực quan toàn bộ trạng thái Public,
zoom 200% hoặc đầy đủ bàn phím/accessibility. Chưa chạy test ứng dụng trong đợt thiết kế này;
kiểm tra canvas không chứng minh API, phân quyền hoặc migration đã hoạt động.

Tham chiếu Cloudflare hiện hành đã truy xuất: [D1 batch API](https://developers.cloudflare.com/d1/worker-api/d1-database/),
[D1 limits](https://developers.cloudflare.com/d1/platform/limits/),
[Workers limits](https://developers.cloudflare.com/workers/platform/limits/).
D1 Free có giới hạn 50 query/invocation, 100 bound parameters/query ở tài liệu hiện tại;
thiết kế dùng query tổng hợp có giới hạn, không gọi mỗi sự kiện một query. Kiểm lại tài liệu
khi thực sự triển khai. Phiên bản hiện tại: Wrangler 4.155.0, Hono 4.11.1,
Drizzle 0.45.4, React 19.2.1; compatibility date 2025-10-08 và nodejs_compat giữ nguyên.

## Bổ sung đã được yêu cầu

Người dùng yêu cầu thiết kế lại email xác nhận vé trong cùng goal: HTML inline/table
thống nhất Blue/Stone, lịch đầy đủ, địa điểm, CTA/link dự phòng và plain text; không
tracking/ảnh ngoài. Kiểm tra giao diện local bằng dữ liệu giả, không gửi email thật.

## Điều chỉnh khi triển khai theo phản hồi

Giữ nguyên hero cũ của team. Thêm hai kiểu lưới/danh sách; bỏ lặp thông tin ở chi tiết;
chỉ một nút đăng nhập ở public; menu tài khoản cuối sidebar chứa đăng xuất. React Router
7.18.5 giữ shell khi chuyển trang và chặn rời form chưa lưu. Làm mới giữ dữ liệu của cùng
truy vấn, chỉ báo bận ở nút; tải trang con có skeleton theo bố cục.
Tham khảo [shadcn sidebar](https://ui.shadcn.com/blocks/sidebar), [Luma](https://luma.com/).
Canvas là bản thiết kế đã duyệt; bằng chứng ứng dụng chạy thật được ghi riêng trong kế hoạch nghiệm thu.
