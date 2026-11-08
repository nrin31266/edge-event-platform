# Database Schema — Edge Event Platform

## 1. Sơ đồ thực thể liên kết (ERD)

```mermaid
erDiagram
    USERS ||--o{ SESSIONS        : "manages"
    USERS ||--o{ ACCOUNTS        : "authenticates via"
    USERS ||--o{ EVENTS          : "creates (Admin)"
    USERS ||--o{ REGISTRATIONS   : "checks in (Staff)"
    USERS ||--o{ CHECKIN_LOGS    : "operates (Staff)"

    EVENTS ||--o{ EVENT_STAFF : "assigns"
    USERS ||--o{ EVENT_STAFF : "works at"

    EVENTS ||--o{ REGISTRATIONS  : "has"
    EVENTS ||--o{ CHECKIN_LOGS   : "records"

    REGISTRATIONS ||--o{ CHECKIN_LOGS : "logs attempts"

    VERIFICATIONS {
        text id PK
        text identifier "Email nhận OTP"
        text value "Mã OTP 6 số"
        integer expires_at "Hết hạn sau 5 phút"
        integer created_at
        integer updated_at
    }

    USERS {
        text id PK
        text name "Tên Admin/Staff"
        text email UK "Normalized lowercased"
        integer email_verified "0 hoặc 1"
        text image
        text role "'admin' | 'staff'"
        integer created_at
        integer updated_at
    }

    SESSIONS {
        text id PK
        text user_id FK
        text token UK
        integer expires_at
        text ip_address
        text user_agent
        integer created_at
        integer updated_at
    }

    ACCOUNTS {
        text id PK
        text user_id FK
        text account_id
        text provider_id "'credential'"
        text password "Hashed password"
        integer created_at
        integer updated_at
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
        text registration_id FK "SET NULL on cancel"
        text scanned_hash "SHA-256 đọc từ camera"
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
> - Thời gian nghiệp vụ dùng `INTEGER` Unix milliseconds. Các bảng Better Auth dùng Drizzle timestamp (giây trong SQLite, Date ở adapter); không áp dụng quy ước ms vào auth seed.
> - Toàn bộ định danh khóa chính dùng kiểu `TEXT` (NanoID hoặc UUIDv4).
> - Toàn bộ email được chuẩn hóa `trim().toLowerCase()` trước khi ghi và truy vấn.

---

### 2.1 Nhóm bảng Xác thực (Better Auth Core Tables)

Attendee (người tham dự) đăng ký công khai không cần tài khoản mật khẩu.  
Bảng `users` chỉ phục vụ **Admin** và **Staff**. Mật khẩu băm được lưu độc lập tại bảng `accounts` theo chuẩn adapter của Better Auth.

#### Bảng `users`

| Cột              | Kiểu      | Ràng buộc                   | Ý nghĩa                               |
| :--------------- | :-------- | :-------------------------- | :------------------------------------ |
| `id`             | `TEXT`    | `PRIMARY KEY`               | Định danh tài khoản (NanoID).         |
| `name`           | `TEXT`    | `NOT NULL`                  | Tên hiển thị của Admin / Staff.       |
| `email`          | `TEXT`    | `NOT NULL, UNIQUE`          | Email đăng nhập.                      |
| `email_verified` | `INTEGER` | `NOT NULL, DEFAULT 0`       | 1 nếu đã xác minh email, 0 nếu chưa.  |
| `image`          | `TEXT`    | `NULLABLE`                  | Ảnh đại diện.                         |
| `role`           | `TEXT`    | `NOT NULL, DEFAULT 'staff'` | Phân quyền: `'admin'` hoặc `'staff'`. |
| `created_at`     | `INTEGER` | `NOT NULL`                  | Unix timestamp (ms) tạo tài khoản.    |
| `updated_at`     | `INTEGER` | `NOT NULL`                  | Unix timestamp (ms) cập nhật.         |

#### Bảng `sessions`

| Cột          | Kiểu      | Ràng buộc                         | Ý nghĩa                                  |
| :----------- | :-------- | :-------------------------------- | :--------------------------------------- |
| `id`         | `TEXT`    | `PRIMARY KEY`                     | Định danh phiên làm việc.                |
| `user_id`    | `TEXT`    | `NOT NULL, FK → users.id CASCADE` | Thuộc tài khoản nào.                     |
| `token`      | `TEXT`    | `NOT NULL, UNIQUE`                | Token gửi về client qua HttpOnly Cookie. |
| `expires_at` | `INTEGER` | `NOT NULL`                        | Thời điểm hết hạn phiên.                 |
| `ip_address` | `TEXT`    | `NULLABLE`                        | IP đăng nhập (audit).                    |
| `user_agent` | `TEXT`    | `NULLABLE`                        | Thiết bị / trình duyệt đăng nhập.        |
| `created_at` | `INTEGER` | `NOT NULL`                        | Thời điểm khởi tạo.                      |
| `updated_at` | `INTEGER` | `NOT NULL`                        | Thời điểm gia hạn phiên.                 |

#### Bảng `accounts`

| Cột           | Kiểu      | Ràng buộc                         | Ý nghĩa                                                                          |
| :------------ | :-------- | :-------------------------------- | :------------------------------------------------------------------------------- |
| `id`          | `TEXT`    | `PRIMARY KEY`                     | Định danh liên kết tài khoản.                                                    |
| `user_id`     | `TEXT`    | `NOT NULL, FK → users.id CASCADE` | Khóa ngoại tới `users`.                                                          |
| `account_id`  | `TEXT`    | `NOT NULL`                        | ID tài khoản của user (với credential provider, Better Auth gán bằng `user_id`). |
| `provider_id` | `TEXT`    | `NOT NULL`                        | `'credential'` (hoặc `'google'`, `'github'`).                                    |
| `password`    | `TEXT`    | `NULLABLE`                        | Mật khẩu băm (Argon2id/Scrypt do Better Auth quản lý).                           |
| `created_at`  | `INTEGER` | `NOT NULL`                        | Thời điểm tạo.                                                                   |
| `updated_at`  | `INTEGER` | `NOT NULL`                        | Thời điểm cập nhật.                                                              |

#### Bảng `verifications` (Verify Token & OTP Tra cứu vé)

| Cột          | Kiểu      | Ràng buộc     | Ý nghĩa                                     |
| :----------- | :-------- | :------------ | :------------------------------------------ |
| `id`         | `TEXT`    | `PRIMARY KEY` | Định danh bản ghi xác thực.                 |
| `identifier` | `TEXT`    | `NOT NULL`    | Email của Attendee hoặc Admin cần xác thực. |
| `value`      | `TEXT`    | `NOT NULL`    | Mã OTP 6 số (hoặc hash của OTP).            |
| `expires_at` | `INTEGER` | `NOT NULL`    | Thời điểm hết hạn mã (mặc định 5 phút).     |
| `created_at` | `INTEGER` | `NOT NULL`    | Thời điểm gửi mã.                           |
| `updated_at` | `INTEGER` | `NOT NULL`    | Thời điểm cập nhật.                         |

---

### 2.2 Bảng `events` (Quản lý Sự kiện & Sức chứa)

| Cột                     | Kiểu      | Ràng buộc                                                 | Ý nghĩa                                                               |
| :---------------------- | :-------- | :-------------------------------------------------------- | :-------------------------------------------------------------------- |
| `id`                    | `TEXT`    | `PRIMARY KEY`                                             | Định danh sự kiện.                                                    |
| `title`                 | `TEXT`    | `NOT NULL`                                                | Tên sự kiện.                                                          |
| `slug`                  | `TEXT`    | `NOT NULL, UNIQUE`                                        | Đường dẫn công khai thân thiện (vd: `cloud-summit-2026`).             |
| `description`           | `TEXT`    | `NULLABLE`                                                | Mô tả chi tiết.                                                       |
| `location`              | `TEXT`    | `NOT NULL`                                                | Địa điểm tổ chức.                                                     |
| `start_time`            | `INTEGER` | `NOT NULL`                                                | Thời điểm bắt đầu sự kiện.                                            |
| `end_time`              | `INTEGER` | `NOT NULL, CHECK (end_time > start_time)`                 | Thời điểm kết thúc sự kiện.                                           |
| `max_capacity`          | `INTEGER` | `NOT NULL, CHECK (max_capacity >= 1)`                     | Sức chứa tối đa cho phép.                                             |
| `current_registrations` | `INTEGER` | `NOT NULL, DEFAULT 0, CHECK (current_registrations >= 0)` | Bộ đếm số người đã đăng ký còn hiệu lực (`confirmed` + `checked_in`). |
| `status`                | `TEXT`    | `NOT NULL, DEFAULT 'draft'`                               | `'draft'`, `'published'`, `'cancelled'`, `'completed'`.               |
| `created_by`            | `TEXT`    | `FK → users.id SET NULL`                                  | Admin phụ trách.                                                      |
| `created_at`            | `INTEGER` | `NOT NULL`                                                | Thời điểm tạo.                                                        |
| `updated_at`            | `INTEGER` | `NOT NULL`                                                | Thời điểm sửa đổi.                                                    |

> **Ràng buộc cứng bảo vệ Sức chứa ở cấp độ DDL:**  
> `CONSTRAINT check_capacity_limit CHECK (current_registrations <= max_capacity)`  
> Đảm bảo không có bất kỳ lệnh SQL nào có thể đẩy số lượng đăng ký vượt quá `max_capacity`.

---

### 2.3 Bảng `registrations` (Đăng ký của Attendee & Vé QR)

| Cột              | Kiểu      | Ràng buộc                           | Ý nghĩa                                                                        |
| :--------------- | :-------- | :---------------------------------- | :----------------------------------------------------------------------------- |
| `id`             | `TEXT`    | `PRIMARY KEY`                       | Định danh lượt đăng ký.                                                        |
| `event_id`       | `TEXT`    | `NOT NULL, FK → events.id RESTRICT` | Không cho phép xóa cứng sự kiện nếu đã có đăng ký.                             |
| `attendee_name`  | `TEXT`    | `NOT NULL`                          | Họ tên người tham dự.                                                          |
| `attendee_email` | `TEXT`    | `NOT NULL`                          | Email nhận vé, chuẩn hóa chữ thường.                                           |
| `attendee_phone` | `TEXT`    | `NULLABLE`                          | Số điện thoại liên hệ.                                                         |
| `ticket_code`    | `TEXT`    | `NOT NULL, UNIQUE`                  | Mã ngắn (vd: `EVT-9K2A1`) dùng để tra cứu hỗ trợ.                              |
| `qr_token_hash`  | `TEXT`    | `NOT NULL, UNIQUE`                  | `SHA-256(raw_token)`. Token gốc không bao giờ lưu trong database.              |
| `status`         | `TEXT`    | `NOT NULL, DEFAULT 'confirmed'`     | `'confirmed'` (chờ check-in), `'checked_in'` (đã vào), `'cancelled'` (đã hủy). |
| `checked_in_at`  | `INTEGER` | `NULLABLE`                          | Thời điểm quét vé thành công.                                                  |
| `checked_in_by`  | `TEXT`    | `NULLABLE, FK → users.id SET NULL`  | Staff thực hiện quét vé.                                                       |
| `created_at`     | `INTEGER` | `NOT NULL`                          | Thời điểm hoàn tất đăng ký.                                                    |
| `updated_at`     | `INTEGER` | `NOT NULL`                          | Thời điểm cập nhật trạng thái.                                                 |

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
| `scanned_hash`    | `TEXT`    | `NOT NULL`                                 | SHA-256 của chuỗi camera đọc được (lưu cả khi vé giả để đối soát).             |
| `staff_id`        | `TEXT`    | `NOT NULL, FK → users.id RESTRICT`         | Nhân viên quét vé.                                                             |
| `scan_result`     | `TEXT`    | `NOT NULL`                                 | Kết quả: `'success'`, `'already_used'`, `'invalid_token'`, `'event_mismatch'`. |
| `scanned_at`      | `INTEGER` | `NOT NULL`                                 | Thời điểm quét (Unix ms) — trục thời gian cho Recharts.                        |

---

### Phân công nhiều–nhiều và ảnh bìa

Migration `0003_massive_norrin_radd.sql` thêm `events.image_url` nullable và bảng
`event_staff`: event_id/staff_id NOT NULL, UNIQUE pair `idx_event_staff_pair`,
reverse index `idx_event_staff_staff_event` cho picker theo Staff. assigned_by nullable
lấy từ Admin session; assigned_at milliseconds. FK event/staff dùng CASCADE,
assigned_by dùng SET NULL. Xóa phân công không tác động checkin_logs/registrations;
quy tắc RESTRICT audit cũ vẫn giữ. Role Staff được kiểm ở server khi phân công và
khi xác thực phiên. Dữ liệu cũ, slug, counters và audit được giữ nguyên; không tự
backfill quyền Staff. Tất cả môi trường phải áp migration trước khi chạy consumer mới.

## 3. Dữ liệu mẫu thực tế

### 3.1 Bảng `users` (Tài khoản Admin & Staff)

| id           | name            | email                    | role    | email_verified |
| :----------- | :-------------- | :----------------------- | :------ | :------------- |
| `usr_adm_01` | Admin Nguyễn    | `admin@example.com`      | `admin` | 1              |
| `usr_stf_01` | Nguyễn Văn Tuấn | `tuan.staff@example.com` | `staff` | 1              |
| `usr_stf_02` | Trần Thị Mai    | `mai.staff@example.com`  | `staff` | 1              |

### 3.2 Bảng `accounts` (Mật khẩu băm do Better Auth quản lý)

| id       | user_id      | account_id   | provider_id  | password (mật khẩu băm an toàn)                  |
| :------- | :----------- | :----------- | :----------- | :----------------------------------------------- |
| `acc_01` | `usr_adm_01` | `usr_adm_01` | `credential` | `$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHQ...`  |
| `acc_02` | `usr_stf_01` | `usr_stf_01` | `credential` | `$argon2id$v=19$m=65536,t=3,p=4$YW5vdGhlcnNh...` |
| `acc_03` | `usr_stf_02` | `usr_stf_02` | `credential` | `$argon2id$v=19$m=65536,t=3,p=4$c2FsdHRocmVl...` |

### 3.3 Bảng `sessions` (Phiên đăng nhập Admin & Staff)

| id       | user_id      | token                    | expires_at      | ip_address     | user_agent               |
| :------- | :----------- | :----------------------- | :-------------- | :------------- | :----------------------- |
| `ses_01` | `usr_adm_01` | `tok_live_admin_9823...` | `1795200000000` | `14.232.208.1` | `Macintosh - Chrome 130` |
| `ses_02` | `usr_stf_01` | `tok_live_staff_1194...` | `1794794400000` | `113.161.72.5` | `iPhone 15 - Safari 18`  |

### 3.4 Bảng `verifications` (Mã OTP tra cứu vé & xác thực)

| id       | identifier (Email)     | value (Mã OTP) | expires_at                     | Diễn giải mục đích                                     |
| :------- | :--------------------- | :------------- | :----------------------------- | :----------------------------------------------------- |
| `ver_01` | `nguyenvana@gmail.com` | `839201`       | `1794708600000` _(còn 5 phút)_ | Mã OTP 6 số để Attendee A đăng nhập tra cứu toàn bộ vé |
| `ver_02` | `tranthib@gmail.com`   | `510294`       | `1794700000000` _(đã hết hạn)_ | Mã OTP tra cứu vé gửi trước đó đã quá hạn              |

### 3.5 Bảng `events` (Sự kiện & Giới hạn sức chứa)

| id                | title                       | slug                | max_capacity | current_reg | status                     |
| :---------------- | :-------------------------- | :------------------ | :----------- | :---------- | :------------------------- |
| `evt_cloud_2026`  | Cloud Computing Summit 2026 | `cloud-summit-2026` | 200          | 2           | `published`                |
| `evt_ai_workshop` | AI Edge Workshop 2026       | `ai-edge-workshop`  | 50           | 50          | `published` _(đã hết chỗ)_ |

### 3.6 Bảng `registrations` (Vé & Người đăng ký)

| id        | event_id         | attendee_name | attendee_email         | ticket_code | status       | checked_in_at             | checked_in_by |
| :-------- | :--------------- | :------------ | :--------------------- | :---------- | :----------- | :------------------------ | :------------ |
| `reg_001` | `evt_cloud_2026` | Nguyễn Văn A  | `nguyenvana@gmail.com` | `EVT-9K2A1` | `checked_in` | `1794708300000` _(08:05)_ | `usr_stf_01`  |
| `reg_002` | `evt_cloud_2026` | Trần Thị B    | `tranthib@gmail.com`   | `EVT-4B7C9` | `confirmed`  | `NULL`                    | `NULL`        |
| `reg_003` | `evt_cloud_2026` | Lê Văn C      | `levanc@gmail.com`     | `EVT-8H3X2` | `cancelled`  | `NULL`                    | `NULL`        |

### 3.7 Bảng `checkin_logs` (Nhật ký quét vé kiểm toán & Analytics)

| id        | event_id         | registration_id | scanned_hash  | staff_id     | scan_result     | scanned_at                | Diễn giải tình huống                                 |
| :-------- | :--------------- | :-------------- | :------------ | :----------- | :-------------- | :------------------------ | :--------------------------------------------------- |
| `log_101` | `evt_cloud_2026` | `reg_001`       | `a3b8e91f...` | `usr_stf_01` | `success`       | `1794708300000` _(08:05)_ | Vé A vào Cửa 1 thành công                            |
| `log_102` | `evt_cloud_2026` | `reg_001`       | `a3b8e91f...` | `usr_stf_02` | `already_used`  | `1794708900000` _(08:15)_ | Vé A quét lần 2 tại Cửa 2 $\rightarrow$ Bị từ chối   |
| `log_103` | `evt_cloud_2026` | `NULL`          | `999abc00...` | `usr_stf_01` | `invalid_token` | `1794709200000` _(08:20)_ | Mã QR giả mạo không tồn tại $\rightarrow$ Bị từ chối |

---

## 4. Các giải pháp kỹ thuật

### 4.1 Đảm bảo tính nguyên tử khi Giữ chỗ và Tạo đăng ký

- **Rủi ro:** Nếu INSERT registration và tăng capacity commit độc lập, request
  đồng thời hoặc lỗi giữa hai statement có thể làm lệch số vé và bộ đếm.
- **Đăng ký:** [Registration router](../../src/worker/routes/registrations.ts)
  gửi hai prepared statement trong cùng `D1Database.batch()`:
  1. `INSERT ... SELECT ... WHERE EXISTS` chỉ tạo registration khi event đang
     `published`, `end_time > now` và `current_registrations < max_capacity`.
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

Atomic UPDATE kiểm tra token hash, confirmed, checked_in_at NULL, published event
và assignment hiện tại (Admin bypass). INSERT success dùng `changes() = 1` trong
cùng D1 batch; lỗi INSERT rollback cả ticket update. Không chèn DML giữa hai câu.
Nếu không đổi dòng, kiểm lại assignment trước khi tra lý do vé và ghi log thất bại.
Hợp đồng chi tiết thuộc
[backend design](backend-design.md#46-endpoint-soát-vé-và-audit-nguyên-tử).

---

### 4.4 Vòng đời QR, Khả năng Xem lại và Cấp lại vé an toàn (định hướng)

Cấp lại vé là thiết kế tương lai, chưa có endpoint reissue trong ứng dụng.

```mermaid
sequenceDiagram
    autonumber
    actor Attendee
    participant Worker as Cloudflare Worker
    participant Brevo as Brevo Email API
    participant D1 as Cloudflare D1

    Note over Attendee, D1: Luồng Xem vé: Nhúng Token vào Secret Link
    Worker->>Brevo: Gửi email link: https://domain/ticket/EVT-9K2A1?token=tkn_abc123...
    Attendee->>Attendee: Mở link trong email bất cứ lúc nào (F5 thoải mái không mất vé)
    Attendee->>Attendee: Trình duyệt đọc token từ URL parameter và tự vẽ mã QR (Client-side)

    Note over Attendee, D1: Luồng Mất vé: Cấp lại vé mới có phạm vi sự kiện
    Attendee->>Worker: POST /api/tickets/reissue { event_id, email } (có xác thực quyền)
    Worker->>Worker: Sinh new_token = "tkn_" + crypto.randomUUID()
    Worker->>D1: UPDATE registrations SET qr_token_hash = SHA-256(new_token)<br/>WHERE event_id = ? AND attendee_email = ? AND status = 'confirmed'
    Note over D1: Bắt buộc lọc theo event_id để không làm lỗi Unique của các sự kiện khác!
    Worker->>Brevo: Gửi email chứa link với new_token
```

- **Sửa lỗi phạm vi sự kiện khi Re-issue:** Câu lệnh cập nhật token vé mới bắt buộc phải lọc theo `event_id` VÀ `attendee_email` (hoặc `id = registration_id`). Tuyệt đối không chỉ lọc theo email, tránh trường hợp 1 người đăng ký nhiều sự kiện bị cập nhật cùng một hash gây lỗi vi phạm `UNIQUE constraint`.
- **Quy định về `ticket_code` (Mã vé ngắn):** Chỉ dùng để hiển thị trên email/giao diện giúp nhân viên tra cứu hồ sơ người tham dự trên hệ thống Admin khi có sự cố. **Không hỗ trợ nhập `ticket_code` để check-in thay cho mã QR** nhằm tránh gian lận lộ mã ngắn.

---

### 4.5 Chính sách Lưu trữ Lịch sử & Chặn Xóa cứng

- Bảng `events` liên kết với `registrations` và `checkin_logs` bằng khóa ngoại **`ON DELETE RESTRICT`**.
- Nếu Admin thực hiện lệnh xóa sự kiện đã có phát sinh lượt đăng ký, database D1 sẽ ném lỗi từ chối ngay lập tức.
- Sự kiện không còn diễn ra chỉ được phép đổi trạng thái sang `'cancelled'`. Dữ liệu đăng ký và lịch sử check-in được bảo toàn vĩnh viễn phục vụ nghiên cứu và thống kê.

---

## 5. Định hướng MVP: Secret Link qua Email (Tối ưu hóa phạm vi)

Để bám sát cam kết **"Attendee không cần đăng nhập"** trong MVP theo khuyến nghị của Mentor:

1. **Secret Link qua Email:**
   - Sau khi đăng ký thành công, giao diện web cho phép tải ngay file ảnh mã QR.
   - Đồng thời, hệ thống gửi 1 email xác nhận chứa đường link xem vé trực tiếp:  
     `https://event.platform/ticket/EVT-9K2A1?token=tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca`
   - Người dùng bấm **F5 thoải mái** mà không cần session hay cookie vì `token` nằm trực tiếp trên URL.
2. **Không mở rộng OTP cho Attendee trong MVP:**
   - Giai đoạn MVP loại bỏ trang `/my-tickets` và tính năng Email OTP của Attendee để tránh làm phình to hệ thống auth.
   - Bảng `users` chỉ dành riêng cho Admin và Staff.
   - Bảng `verifications` được giữ nguyên trong schema DDL để phục vụ các tính năng xác thực nội bộ của Better Auth và sẵn sàng cho việc mở rộng Passwordless OTP cho Attendee ở Phase 2.
3. **Dịch vụ gửi Email qua Cloudflare Workers: Brevo**
   - Worker gọi HTTPS API của Brevo bằng `fetch` để gửi email xác nhận chứa link vé.
   - Cấu hình người gửi, API key, chế độ mô phỏng và giới hạn gửi nằm trong
     [hướng dẫn email](../development/setup.md#ticket-email-with-brevo).

---

## 6. Nguồn DDL thực thi

[Drizzle schema](../../src/worker/db/schema.ts) và [migrations](../../drizzle/)
sở hữu DDL đầy đủ. Dùng migration additive, không chép lại DDL giản lược từ tài
liệu để tạo DB; cách đó bỏ sót auth columns/indexes và các migration tiếp theo.
Xem [setup](../development/setup.md) để áp migration local; không reset DB có dữ liệu.

## Event soft deletion

Migration `0004_event_soft_delete.sql` adds nullable `events.deleted_at` and the
`(deleted_at, status, start_time)` index. Existing events remain active (`NULL`).
Deletion retains related rows and the original status; it never frees or rewrites
registration counters. Apply this migration before deploying code that queries
`deleted_at`. See [backend contracts](backend-design.md#45-nhóm-api-quản-trị-viên-admin-endpoints)
for access and write rules.
