# Database Schema — Edge Event Platform

## 1. Sơ đồ thực thể liên kết (ERD)

```mermaid
erDiagram
    USERS ||--o{ SESSIONS        : "manages"
    USERS ||--o{ ACCOUNTS        : "authenticates via"
    USERS |o--o{ EVENTS          : "creates (Admin)"
    USERS |o--o{ REGISTRATIONS   : "checks in (Admin/Staff)"
    USERS ||--o{ CHECKIN_LOGS    : "operates (Admin/Staff)"

    EVENTS ||--o{ EVENT_STAFF : "assigns"
    USERS ||--o{ EVENT_STAFF : "works at"
    USERS |o--o{ EVENT_STAFF : "assigned_by (Admin)"

    EVENTS ||--o{ REGISTRATIONS  : "has"
    EVENTS ||--o{ CHECKIN_LOGS   : "records"

    REGISTRATIONS |o--o{ CHECKIN_LOGS : "logs attempts"

    VERIFICATIONS {
        text id PK
        text identifier "Better Auth identifier"
        text value "Better Auth verification value"
        integer expires_at "Unix seconds"
        integer created_at "Unix seconds"
        integer updated_at "Unix seconds"
    }

    USERS {
        text id PK
        text name "Tên Admin/Staff"
        text email UK "Normalized lowercased"
        integer email_verified "0 hoặc 1"
        text image
        text role "'admin' | 'staff'"
        integer banned "Nullable boolean; default false"
        text ban_reason
        integer ban_expires "Nullable Unix seconds"
        integer created_at "Unix seconds"
        integer updated_at "Unix seconds"
    }

    SESSIONS {
        text id PK
        text user_id FK
        text token UK
        integer expires_at "Unix seconds"
        text ip_address
        text user_agent
        text impersonated_by "Nullable; no FK"
        integer created_at "Unix seconds"
        integer updated_at "Unix seconds"
    }

    ACCOUNTS {
        text id PK
        text user_id FK
        text account_id
        text provider_id "'credential'"
        text password "Hashed password"
        text access_token
        text refresh_token
        text id_token
        integer access_token_expires_at "Nullable plain integer"
        integer refresh_token_expires_at "Nullable plain integer"
        text scope
        integer created_at "Unix seconds"
        integer updated_at "Unix seconds"
    }

    EVENTS {
        text id PK
        text title
        text slug UK
        text description
        text image_url "Optional HTTPS cover"
        text location
        integer start_time
        integer end_time
        integer max_capacity "CHECK >= 1"
        integer current_registrations "CHECK <= max_capacity"
        text status "'draft' | 'published' | 'cancelled' | 'completed'"
        integer deleted_at "Nullable Unix ms; soft delete"
        text created_by FK
        integer created_at
        integer updated_at
    }

    EVENT_STAFF {
        text event_id FK
        text staff_id FK
        text assigned_by FK
        integer assigned_at "Unix ms"
    }

    REGISTRATIONS {
        text id PK
        text event_id FK "RESTRICT delete"
        text attendee_name
        text attendee_email "Normalized lowercased"
        text attendee_phone
        text ticket_code UK "Tra cứu hỗ trợ (EVT-xxxxx)"
        text qr_token_hash UK "SHA-256(raw_token)"
        text status "'confirmed' | 'checked_in' | 'cancelled'"
        integer checked_in_at "CHECK consistency"
        text checked_in_by FK
        integer created_at
        integer updated_at
    }

    CHECKIN_LOGS {
        text id PK
        text event_id FK "RESTRICT delete"
        text registration_id FK "SET NULL on physical delete"
        text scanned_hash "SHA-256 của token quét"
        text staff_id FK "RESTRICT delete"
        text scan_result "'success' | 'already_used' | 'invalid_token' | 'event_mismatch'"
        integer scanned_at "Unix ms - Time series"
    }
```

---

## 2. Thiết kế chi tiết từng bảng

> **Quy ước kiểu dữ liệu:**  
> Hệ cơ sở dữ liệu Cloudflare D1 chạy trên nhân SQLite.
>
> - Thời gian nghiệp vụ (`events`, `event_staff`, `registrations`, `checkin_logs`) dùng `INTEGER` Unix milliseconds. Auth dùng Drizzle `mode: "timestamp"` cho `created_at`, `updated_at`, `expires_at` và `users.ban_expires`: giây trong SQLite, `Date` ở adapter. Riêng hai cột `accounts.*_token_expires_at` hiện là integer thuần nullable, không có timestamp mode; luồng credential hiện tại không sử dụng chúng. Không áp dụng quy ước ms vào auth seed.
> - Toàn bộ định danh khóa chính dùng kiểu `TEXT` (NanoID hoặc UUIDv4).
> - Toàn bộ email được chuẩn hóa `trim().toLowerCase()` trước khi ghi và truy vấn.

---

### 2.1 Nhóm bảng Xác thực (Better Auth Core Tables)

Attendee (người tham dự) đăng ký công khai không cần tài khoản mật khẩu.  
Bảng `users` chỉ phục vụ **Admin** và **Staff**. Mật khẩu băm được lưu độc lập tại bảng `accounts` theo chuẩn adapter của Better Auth.

#### Bảng `users`

| Cột              | Kiểu      | Ràng buộc                               | Ý nghĩa                                         |
| :--------------- | :-------- | :-------------------------------------- | :---------------------------------------------- |
| `id`             | `TEXT`    | `PRIMARY KEY`                           | Định danh tài khoản dạng text.                  |
| `name`           | `TEXT`    | `NOT NULL`                              | Tên hiển thị của Admin / Staff.                 |
| `email`          | `TEXT`    | `NOT NULL, UNIQUE`                      | Email đăng nhập.                                |
| `email_verified` | `INTEGER` | `NOT NULL, DEFAULT 0`                   | 1 nếu đã xác minh email, 0 nếu chưa.            |
| `image`          | `TEXT`    | `NULLABLE`                              | Ảnh đại diện.                                   |
| `role`           | `TEXT`    | `NOT NULL, DEFAULT 'staff', CHECK enum` | Phân quyền: `'admin'` hoặc `'staff'`.           |
| `banned`         | `INTEGER` | `NULLABLE, DEFAULT 0`                   | Cờ khóa tài khoản của Better Auth admin plugin. |
| `ban_reason`     | `TEXT`    | `NULLABLE`                              | Lý do khóa.                                     |
| `ban_expires`    | `INTEGER` | `NULLABLE`                              | Thời điểm hết khóa (Unix giây).                 |
| `created_at`     | `INTEGER` | `NOT NULL`                              | Unix timestamp (giây) tạo tài khoản.            |
| `updated_at`     | `INTEGER` | `NOT NULL`                              | Unix timestamp (giây) cập nhật.                 |

#### Bảng `sessions`

| Cột               | Kiểu      | Ràng buộc                         | Ý nghĩa                                  |
| :---------------- | :-------- | :-------------------------------- | :--------------------------------------- |
| `id`              | `TEXT`    | `PRIMARY KEY`                     | Định danh phiên làm việc.                |
| `user_id`         | `TEXT`    | `NOT NULL, FK → users.id CASCADE` | Thuộc tài khoản nào.                     |
| `token`           | `TEXT`    | `NOT NULL, UNIQUE`                | Token gửi về client qua HttpOnly Cookie. |
| `expires_at`      | `INTEGER` | `NOT NULL`                        | Thời điểm hết hạn phiên (Unix giây).     |
| `ip_address`      | `TEXT`    | `NULLABLE`                        | IP đăng nhập (audit).                    |
| `impersonated_by` | `TEXT`    | `NULLABLE`                        | Metadata admin plugin, không có FK.      |
| `user_agent`      | `TEXT`    | `NULLABLE`                        | Thiết bị / trình duyệt đăng nhập.        |
| `created_at`      | `INTEGER` | `NOT NULL`                        | Thời điểm khởi tạo (Unix giây).          |
| `updated_at`      | `INTEGER` | `NOT NULL`                        | Thời điểm cập nhật phiên (Unix giây).    |

#### Bảng `accounts`

| Cột           | Kiểu      | Ràng buộc                         | Ý nghĩa                                                                          |
| :------------ | :-------- | :-------------------------------- | :------------------------------------------------------------------------------- |
| `id`          | `TEXT`    | `PRIMARY KEY`                     | Định danh liên kết tài khoản.                                                    |
| `user_id`     | `TEXT`    | `NOT NULL, FK → users.id CASCADE` | Khóa ngoại tới `users`.                                                          |
| `account_id`  | `TEXT`    | `NOT NULL`                        | ID tài khoản của user (với credential provider, Better Auth gán bằng `user_id`). |
| `provider_id` | `TEXT`    | `NOT NULL`                        | Hiện cấu hình `'credential'`; chưa bật social providers.                         |
| `password`    | `TEXT`    | `NULLABLE`                        | Mật khẩu băm do Better Auth quản lý.                                             |
| `created_at`  | `INTEGER` | `NOT NULL`                        | Thời điểm tạo (Unix giây).                                                       |
| `updated_at`  | `INTEGER` | `NOT NULL`                        | Thời điểm cập nhật (Unix giây).                                                  |

Các cột bổ sung từ migration `0001`: `access_token`, `refresh_token`,
`id_token`, `scope` là `TEXT NULLABLE`; `access_token_expires_at`,
`refresh_token_expires_at` là `INTEGER NULLABLE` thuần như lưu ý ở trên.

#### Bảng `verifications` (Better Auth)

| Cột          | Kiểu      | Ràng buộc     | Ý nghĩa                                  |
| :----------- | :-------- | :------------ | :--------------------------------------- |
| `id`         | `TEXT`    | `PRIMARY KEY` | Định danh bản ghi xác thực.              |
| `identifier` | `TEXT`    | `NOT NULL`    | Định danh do Better Auth quản lý.        |
| `value`      | `TEXT`    | `NOT NULL`    | Giá trị xác thực do Better Auth quản lý. |
| `expires_at` | `INTEGER` | `NOT NULL`    | Hết hạn (Unix giây).                     |
| `created_at` | `INTEGER` | `NOT NULL`    | Thời điểm tạo (Unix giây).               |
| `updated_at` | `INTEGER` | `NOT NULL`    | Thời điểm cập nhật (Unix giây).          |

Schema adapter có bảng này không có nghĩa ứng dụng đã bật OTP. Cấu hình hiện tại
trong [auth.ts](../../src/worker/auth.ts) không có plugin Email OTP hoặc luồng
Attendee tra cứu vé qua OTP; không có cam kết mã 6 số hay TTL 5 phút.

---

### 2.2 Bảng `events` (Quản lý Sự kiện & Sức chứa)

| Cột                     | Kiểu      | Ràng buộc                                                 | Ý nghĩa                                                               |
| :---------------------- | :-------- | :-------------------------------------------------------- | :-------------------------------------------------------------------- |
| `id`                    | `TEXT`    | `PRIMARY KEY`                                             | Định danh sự kiện.                                                    |
| `title`                 | `TEXT`    | `NOT NULL`                                                | Tên sự kiện.                                                          |
| `slug`                  | `TEXT`    | `NOT NULL, UNIQUE`                                        | Đường dẫn công khai thân thiện (vd: `cloud-summit-2026`).             |
| `description`           | `TEXT`    | `NULLABLE`                                                | Mô tả chi tiết.                                                       |
| `image_url`             | `TEXT`    | `NULLABLE`                                                | URL ảnh bìa; API kiểm tra HTTPS.                                      |
| `deleted_at`            | `INTEGER` | `NULLABLE`                                                | Unix ms khi soft delete; `NULL` nếu chưa xóa.                         |
| `location`              | `TEXT`    | `NOT NULL`                                                | Địa điểm tổ chức.                                                     |
| `start_time`            | `INTEGER` | `NOT NULL`                                                | Thời điểm bắt đầu sự kiện.                                            |
| `end_time`              | `INTEGER` | `NOT NULL, CHECK (end_time > start_time)`                 | Thời điểm kết thúc sự kiện.                                           |
| `max_capacity`          | `INTEGER` | `NOT NULL, CHECK (max_capacity >= 1)`                     | Sức chứa tối đa cho phép.                                             |
| `current_registrations` | `INTEGER` | `NOT NULL, DEFAULT 0, CHECK (current_registrations >= 0)` | Bộ đếm số người đã đăng ký còn hiệu lực (`confirmed` + `checked_in`). |
| `status`                | `TEXT`    | `NOT NULL, DEFAULT 'draft', CHECK enum`                   | `'draft'`, `'published'`, `'cancelled'`, `'completed'`.               |
| `created_by`            | `TEXT`    | `FK → users.id SET NULL`                                  | Admin phụ trách.                                                      |
| `created_at`            | `INTEGER` | `NOT NULL`                                                | Thời điểm tạo.                                                        |
| `updated_at`            | `INTEGER` | `NOT NULL`                                                | Thời điểm sửa đổi.                                                    |

> **Ràng buộc cứng bảo vệ Sức chứa ở cấp độ DDL:**  
> `CONSTRAINT check_capacity_limit CHECK (current_registrations <= max_capacity)`  
> Đảm bảo không có bất kỳ lệnh SQL nào có thể đẩy số lượng đăng ký vượt quá `max_capacity`.

---

### 2.3 Bảng `registrations` (Đăng ký của Attendee & Vé QR)

| Cột              | Kiểu      | Ràng buộc                                   | Ý nghĩa                                                                        |
| :--------------- | :-------- | :------------------------------------------ | :----------------------------------------------------------------------------- |
| `id`             | `TEXT`    | `PRIMARY KEY`                               | Định danh lượt đăng ký.                                                        |
| `event_id`       | `TEXT`    | `NOT NULL, FK → events.id RESTRICT`         | Không cho phép xóa cứng sự kiện nếu đã có đăng ký.                             |
| `attendee_name`  | `TEXT`    | `NOT NULL`                                  | Họ tên người tham dự.                                                          |
| `attendee_email` | `TEXT`    | `NOT NULL`                                  | Email nhận vé, chuẩn hóa chữ thường.                                           |
| `attendee_phone` | `TEXT`    | `NULLABLE`                                  | Số điện thoại liên hệ.                                                         |
| `ticket_code`    | `TEXT`    | `NOT NULL, UNIQUE`                          | Mã ngắn (vd: `EVT-9K2A1`) dùng để tra cứu hỗ trợ.                              |
| `qr_token_hash`  | `TEXT`    | `NOT NULL, UNIQUE`                          | `SHA-256(raw_token)`. Token gốc không bao giờ lưu trong database.              |
| `status`         | `TEXT`    | `NOT NULL, DEFAULT 'confirmed', CHECK enum` | `'confirmed'` (chờ check-in), `'checked_in'` (đã vào), `'cancelled'` (đã hủy). |
| `checked_in_at`  | `INTEGER` | `NULLABLE`                                  | Thời điểm quét vé thành công.                                                  |
| `checked_in_by`  | `TEXT`    | `NULLABLE, FK → users.id SET NULL`          | Admin hoặc Staff thực hiện quét vé.                                            |
| `created_at`     | `INTEGER` | `NOT NULL`                                  | Thời điểm hoàn tất đăng ký.                                                    |
| `updated_at`     | `INTEGER` | `NOT NULL`                                  | Thời điểm cập nhật trạng thái.                                                 |

> **Ràng buộc kiểm soát trạng thái check-in nhất quán:**  
> `CONSTRAINT check_checkin_consistency CHECK ((status = 'checked_in' AND checked_in_at IS NOT NULL) OR (status != 'checked_in' AND checked_in_at IS NULL))`  
> Ngăn chặn hoàn toàn lỗi logic: có trạng thái `checked_in` nhưng không có timestamp hoặc ngược lại.

---

### 2.4 Bảng `checkin_logs` (Nhật ký quét vé kiểm toán & Analytics)

| Cột               | Kiểu      | Ràng buộc                                  | Ý nghĩa                                                                        |
| :---------------- | :-------- | :----------------------------------------- | :----------------------------------------------------------------------------- |
| `id`              | `TEXT`    | `PRIMARY KEY`                              | Định danh lượt quét.                                                           |
| `event_id`        | `TEXT`    | `NOT NULL, FK → events.id RESTRICT`        | Sự kiện đang soát vé.                                                          |
| `registration_id` | `TEXT`    | `NULLABLE, FK → registrations.id SET NULL` | Vé bị quét. `NULL` nếu là mã giả / không tìm thấy.                             |
| `scanned_hash`    | `TEXT`    | `NOT NULL`                                 | SHA-256 của token đầu vào (camera hoặc nhập tay; kể cả mã không hợp lệ).       |
| `staff_id`        | `TEXT`    | `NOT NULL, FK → users.id RESTRICT`         | Admin hoặc Staff quét vé.                                                      |
| `scan_result`     | `TEXT`    | `NOT NULL, CHECK enum`                     | Kết quả: `'success'`, `'already_used'`, `'invalid_token'`, `'event_mismatch'`. |
| `scanned_at`      | `INTEGER` | `NOT NULL`                                 | Thời điểm quét (Unix ms) — trục thời gian cho Recharts.                        |

---

### Phân công nhiều–nhiều và ảnh bìa

Migration `0003_massive_norrin_radd.sql` thêm `events.image_url` nullable và bảng
`event_staff`: event_id/staff_id NOT NULL, UNIQUE pair `idx_event_staff_pair`,
không có primary key riêng;
reverse index `idx_event_staff_staff_event` cho picker theo Staff. assigned_by nullable
lấy từ Admin session; assigned_at milliseconds. Index
`idx_events_status_start_time` phục vụ lọc trạng thái/thời gian; index
soft delete được mô tả ở mục 4.5. FK event/staff dùng CASCADE,
assigned_by dùng SET NULL. Xóa phân công không tác động checkin_logs/registrations;
quy tắc RESTRICT audit cũ vẫn giữ. Role Staff được kiểm ở server khi phân công và
khi xác thực phiên. Dữ liệu cũ, slug, counters và audit được giữ nguyên; không tự
backfill quyền Staff. Tất cả môi trường phải áp migration trước khi chạy consumer mới.

## 3. Ví dụ đơn vị thời gian (minh họa, không phải dữ liệu hosted)

Cùng một thời điểm có hai cách lưu tùy cột:

| Cột ví dụ                                                                  | Giá trị SQLite minh họa | Đơn vị                          |
| :------------------------------------------------------------------------- | ----------------------: | :------------------------------ |
| `users.created_at`, `sessions.expires_at`, `verifications.expires_at`      |            `1794708300` | Unix giây qua Drizzle timestamp |
| `events.start_time`, `registrations.created_at`, `checkin_logs.scanned_at` |         `1794708300000` | Unix milliseconds               |

Không dùng các số trên để sửa dữ liệu thật. Không đưa password hash, session token
hoặc bản ghi OTP giả vào ví dụ; bằng chứng dữ liệu đã kiểm chứng được dẫn từ
[cloud evaluation](cloud-computing.md#production-verification-2026-11-11).

---

## 4. Các giải pháp kỹ thuật

### 4.1 Đảm bảo tính nguyên tử khi Giữ chỗ và Tạo đăng ký

- **Rủi ro:** Nếu INSERT registration và tăng capacity commit độc lập, request
  đồng thời hoặc lỗi giữa hai statement có thể làm lệch số vé và bộ đếm.
- **Đăng ký:** [Registration router](../../src/worker/routes/registrations.ts)
  gửi hai prepared statement trong cùng `D1Database.batch()`:
  1. `INSERT ... SELECT ... WHERE EXISTS` chỉ tạo registration khi event đang
     `published`, `deleted_at IS NULL`, `end_time > now` và `current_registrations < max_capacity`.
  2. UPDATE chỉ tăng counter khi registration mới tồn tại và event còn chỗ.
     Cả hai statement phải đổi đúng một dòng để request thành công.
     Nếu unique constraint hoặc statement nào thất bại, D1 rollback toàn bộ batch;
     không dùng compensating UPDATE ở request riêng.
- **Hủy đăng ký:** Trong một batch, UPDATE event giảm counter chỉ khi tìm thấy
  vé `confirmed` khớp event/email/ticket code và counter dương. UPDATE registration
  liền sau chỉ chuyển vé sang `cancelled` khi `changes() = 1`. Không đảo thứ tự
  hoặc chèn DML giữa hai statement. Vì cùng transaction, hủy lặp hoặc hủy đồng
  thời không trả chỗ nhiều lần.
- **Check-in:** Quy tắc UPDATE vé và success audit log cùng transaction được
  mô tả tại [backend design](backend-design.md#46-endpoint-soát-vé-và-audit-nguyên-tử).

[D1 batch API](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)
đảm bảo rollback toàn bộ chuỗi nếu có statement thất bại. Các integration test
chạy trên Workers/D1 cục bộ kiểm tra giữ chỗ đồng thời, trùng email, hủy đồng thời
và rollback khi ghi check-in audit log lỗi.

### 4.2 Partial Unique Index: Hỗ trợ Đăng ký lại sau khi Hủy

Nếu áp dụng `UNIQUE(event_id, attendee_email)` đơn thuần, khi một người hủy vé, email của họ vẫn chiếm giữ khóa unique khiến họ không thể đăng ký lại.

**Giải pháp:** Áp dụng **Partial Index (Chỉ mục có điều kiện)** của SQLite:

```sql
CREATE UNIQUE INDEX idx_registrations_active_email
ON registrations(event_id, attendee_email)
WHERE status != 'cancelled';
```

- **Ý nghĩa:** Chỉ các bản ghi có trạng thái `confirmed` hoặc `checked_in` mới bị áp dụng ràng buộc duy nhất. Nếu bản ghi trước đó đã `cancelled`, người dùng hoàn toàn có thể đăng ký lại mà không vi phạm dữ liệu.

---

### 4.3 Bảo vệ Check-in và Audit

Atomic UPDATE kiểm tra token hash, confirmed, checked_in_at NULL, published event chưa soft delete
và assignment hiện tại (Admin bypass). INSERT success dùng `changes() = 1` trong
cùng D1 batch; lỗi INSERT rollback cả ticket update. Không chèn DML giữa hai câu.
Nếu không đổi dòng, kiểm lại assignment trước khi tra lý do vé và ghi log thất bại.
Hợp đồng chi tiết thuộc
[backend design](backend-design.md#46-endpoint-soát-vé-và-audit-nguyên-tử).

---

### 4.4 Xem vé hiện tại và cấp lại vé (đề xuất)

Luồng đã triển khai: mở secret link → Worker xác minh `ticketCode` và hash token
qua D1 → trả dữ liệu vé → UI hiển thị QR khi vé còn dùng được. Reload vẫn gọi API;
trình duyệt không tự coi token trên URL là vé hợp lệ. Hợp đồng thuộc
[backend design](backend-design.md#45-danh-sách-endpoints-nghiệp-vụ-sự-kiện--đăng-ký).
`ticket_code` là mã hỗ trợ, không thay raw token để check-in.

**Chỉ là hướng phát triển, chưa triển khai:** sơ đồ sau mô tả ý tưởng reissue,
không phải endpoint hoặc luồng OTP đang chạy. Cơ chế xác minh người yêu cầu,
rate limit và xử lý gửi email thất bại cần được thiết kế trước khi hiện thực.

```mermaid
sequenceDiagram
    actor Attendee
    participant Worker as Worker (đề xuất)
    participant D1 as D1
    participant Email as Email provider
    Attendee->>Worker: Yêu cầu cấp lại vé (endpoint đề xuất /api/tickets/reissue)
    Worker->>Worker: Xác minh quyền yêu cầu (chưa triển khai)
    Worker->>D1: Thay hash token của đúng đăng ký confirmed trong đúng sự kiện
    Worker->>Email: Gửi secret link chứa token mới
```

Đề xuất phải lọc theo registration ID hoặc cặp event/email, tránh thay hash của
nhiều vé cùng email và vi phạm unique index. Token cũ sẽ không còn hợp lệ.

---

### 4.5 Chính sách lưu lịch sử: cancellation, soft delete và physical delete

- **Cancellation:** thay trạng thái nghiệp vụ thành `cancelled`, không xóa dòng.
  Hủy đăng ký `confirmed` trả chỗ theo batch ở mục 4.1; hủy sự kiện là chuyển
  trạng thái sự kiện, không đồng nghĩa xóa registrations hoặc audit logs.
- **Soft delete sự kiện:** API Admin `DELETE` cập nhật `events.deleted_at` và
  `updated_at`, giữ nguyên status, counters, registrations, assignments và logs.
  Migration `0004_event_soft_delete.sql` thêm cột này và index
  `(deleted_at, status, start_time)`; dữ liệu cũ có `deleted_at = NULL`.
  Quy tắc truy cập/ghi và việc chưa có restore endpoint thuộc
  [Admin endpoints](backend-design.md#45-nhóm-api-quản-trị-viên-admin-endpoints).
- **Physical delete:** lệnh SQL `DELETE` thật chịu ràng buộc FK. `events` bị
  `RESTRICT` nếu còn registration hoặc check-in log; đây không phải thao tác
  soft delete của API. Xóa vật lý registration làm `checkin_logs.registration_id`
  thành `NULL` theo FK, còn cancellation không kích hoạt `ON DELETE SET NULL`.
  Xóa vật lý event được phép bởi FK sẽ cascade assignments; xóa user có audit log
  bị `RESTRICT`.

Việc giữ dữ liệu khi soft delete bảo toàn lịch sử hiện có, không phải cam kết lưu
vĩnh viễn. Chưa có chính sách thời hạn lưu/purge tự động hoặc restore đã kiểm chứng.

---

## 5. Phạm vi vé và email hiện tại

Attendee không cần tài khoản; `users` dành cho Admin/Staff. Hợp đồng secret link,
trạng thái vé và phản hồi API thuộc [backend design](backend-design.md);
cấu hình Brevo, chế độ mô phỏng và giới hạn gửi thuộc
[setup email](../development/setup.md#ticket-email-with-brevo).
OTP tra cứu và reissue chưa triển khai; bảng `verifications` không chứng minh
các chức năng đó. Inbox delivery vẫn nằm ngoài phạm vi kiểm chứng hosted đã ghi nhận.

---

## 6. Nguồn DDL thực thi

[Drizzle schema](../../src/worker/db/schema.ts) và [migrations](../../drizzle/)
sở hữu DDL đầy đủ. Dùng migration additive, không chép lại DDL giản lược từ tài
liệu để tạo DB; cách đó bỏ sót auth columns/indexes và các migration tiếp theo.
Xem [setup](../development/setup.md) để áp migration local; không reset DB có dữ liệu.
