# Database Schema — Edge Event Platform

## 1. Sơ đồ thực thể liên kết (ERD)

```mermaid
erDiagram
    USERS ||--o{ SESSIONS        : "manages"
    USERS ||--o{ ACCOUNTS        : "authenticates via"
    USERS ||--o{ EVENTS          : "creates (Admin)"
    USERS ||--o{ REGISTRATIONS   : "checks in (Staff)"
    USERS ||--o{ CHECKIN_LOGS    : "operates (Staff)"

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
        text location
        integer start_time
        integer end_time
        integer max_capacity "CHECK >= 1"
        integer current_registrations "CHECK <= max_capacity"
        text status "'draft' | 'published' | 'cancelled' | 'completed'"
        text created_by FK
        integer created_at
        integer updated_at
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
> - Toàn bộ thời gian dùng kiểu `INTEGER` (Unix epoch milliseconds).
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

- **Vấn đề Race Condition tiềm ẩn:** Nếu thực hiện tạo bản ghi đăng ký trước rồi mới tăng bộ đếm sau, trong trường hợp chỉ còn 1 chỗ trống, 2 request đồng thời có thể cùng đọc trạng thái cũ và cùng tạo thành công 2 bản đăng ký. Khi câu lệnh tăng counter thứ 2 chạy, constraint `current_registrations <= max_capacity` sẽ chặn tăng counter, nhưng **2 bản đăng ký đã tồn tại trong database** (gây overbooking).
- **Quy trình chuẩn mực (Atomic Reservation First):**
  1. **Bước 1: Giữ chỗ có điều kiện nguyên tử (Atomic Counter Increment):**

     ```sql
     UPDATE events
     SET current_registrations = current_registrations + 1, updated_at = ?
     WHERE id = ?
       AND status = 'published'
       AND current_registrations < max_capacity;
     ```
  2. **Bước 2: Kiểm tra kết quả giữ chỗ:**
     - Nếu `meta.changes === 0`: Lập tức ngắt luồng và trả về `409 Conflict: Sự kiện đã hết chỗ hoặc chưa công bố`. Không có bản đăng ký nào được tạo.
     - Nếu `meta.changes === 1`: Đã giữ chỗ thành công! Tiếp tục thực thi `INSERT INTO registrations (...)`.
  3. **Bước 3: Hoàn tác counter nếu tạo đăng ký thất bại (Compensating Transaction):**
     - Nếu câu lệnh `INSERT INTO registrations` bị lỗi (ví dụ: vi phạm Partial Unique Index do trùng email):
       Worker bắt lỗi trong khối `catch` và hoàn tác bộ đếm ngay lập tức:

       ```sql
       UPDATE events
       SET current_registrations = current_registrations - 1, updated_at = ?
       WHERE id = ?;
       ```

- **Quy trình Hủy đăng ký an toàn (Cancellation):**
  - Chạy lệnh cập nhật trạng thái vé:

    ```sql
    UPDATE registrations
    SET status = 'cancelled', updated_at = ?
    WHERE id = ? AND status = 'confirmed';
    ```
  - **Chỉ khi `meta.changes === 1`** (chứng tỏ thực sự chuyển từ `confirmed` sang `cancelled`, không phải request spam hủy lần 2):
    Mới thực thi giảm bộ đếm sự kiện:

    ```sql
    UPDATE events
    SET current_registrations = current_registrations - 1, updated_at = ?
    WHERE id = ?;
    ```

    _Đảm bảo một vé bị gửi nhiều request hủy cũng không bao giờ làm giảm counter quá số lần cho phép._

---

> **Cập nhật implementation (Pha 3):** Luồng giữ chỗ và tạo đăng ký hiện được
> gửi trong một `D1Database.batch()` transaction, không còn là hai request D1
> độc lập với compensating rollback. Statement đầu chỉ tạo registration khi
> event đang `published` và còn chỗ; statement sau chỉ tăng counter khi
> registration vừa tạo tồn tại. Nếu partial unique index hoặc statement nào
> thất bại, D1 rollback toàn bộ batch. Luồng hủy đăng ký cũng batch việc trả chỗ
> và chuyển trạng thái `cancelled` để hai thay đổi không thể commit riêng rẽ.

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

### 4.3 Bảo vệ Thao tác Check-in & Kiểm soát Log chính xác

1. **Chặn quét vé của sự kiện đã bị Hủy:**
   Mệnh đề `WHERE` kiểm tra trực tiếp trạng thái của sự kiện:

   ```sql
   UPDATE registrations
   SET
     status = 'checked_in',
     checked_in_at = ?,
     checked_in_by = ?,
     updated_at = ?
   WHERE qr_token_hash = ?
     AND status = 'confirmed'
     AND event_id IN (SELECT id FROM events WHERE id = ? AND status = 'published');
   ```
2. **Không gom mù quáng UPDATE vé và INSERT log success vào batch:**
   - Trong SQLite / Cloudflare D1, nếu câu lệnh `UPDATE` tác động 0 dòng (`meta.changes === 0`), D1 **không** coi đó là lỗi SQL syntax/runtime. Do đó, nếu nạp sẵn câu `INSERT INTO checkin_logs (scan_result='success')` vào cùng batch, D1 vẫn thực thi câu insert đó $\rightarrow$ dẫn đến tình trạng vé quét lần 2 (đã dùng) nhưng vẫn sinh thêm 1 log `success`!
   - **Quy trình 2 bước kiểm soát chặt chẽ:**
     - **Bước 1:** Thực thi câu lệnh Atomic Conditional Update vé ở trên.
     - **Bước 2:** Đọc kết quả `result.meta.changes`:
       - **Nếu `meta.changes === 1`:**
         Vé hợp lệ và vừa chuyển trạng thái thành công! Ghi log kiểm toán:
         `INSERT INTO checkin_logs (..., scan_result = 'success')` $\rightarrow$ Trả về `200 OK`.
       - **Nếu `meta.changes === 0`:**
         Cập nhật thất bại. Worker tra cứu lý do cụ thể bằng 1 câu SELECT:
         - Không tìm thấy hash: Ghi log `invalid_token` $\rightarrow$ Trả về `404`.
         - Trạng thái đã là `checked_in`: Ghi log `already_used` $\rightarrow$ Trả về `409`.
         - Sự kiện không `published`: Ghi log `event_mismatch` $\rightarrow$ Trả về `400`.

---

### 4.4 Vòng đời QR, Khả năng Xem lại và Cấp lại vé an toàn

```mermaid
sequenceDiagram
    autonumber
    actor Attendee
    participant Worker as Cloudflare Worker
    participant Resend as Resend Email API
    participant D1 as Cloudflare D1

    Note over Attendee, D1: Luồng Xem vé: Nhúng Token vào Secret Link
    Worker->>Resend: Gửi email link: https://domain/ticket/EVT-9K2A1?token=tkn_abc123...
    Attendee->>Attendee: Mở link trong email bất cứ lúc nào (F5 thoải mái không mất vé)
    Attendee->>Attendee: Trình duyệt đọc token từ URL parameter và tự vẽ mã QR (Client-side)

    Note over Attendee, D1: Luồng Mất vé: Cấp lại vé mới có phạm vi sự kiện
    Attendee->>Worker: POST /api/tickets/reissue { event_id, email } (có xác thực quyền)
    Worker->>Worker: Sinh new_token = "tkn_" + crypto.randomUUID()
    Worker->>D1: UPDATE registrations SET qr_token_hash = SHA-256(new_token)<br/>WHERE event_id = ? AND attendee_email = ? AND status = 'confirmed'
    Note over D1: Bắt buộc lọc theo event_id để không làm lỗi Unique của các sự kiện khác!
    Worker->>Resend: Gửi email chứa link với new_token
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
3. **Dịch vụ gửi Email qua Cloudflare Workers: Resend**
   - Sử dụng Resend REST API thông qua hàm `fetch` native của Workers (3,000 email/tháng miễn phí).
   - Đảm bảo gửi email vé nhanh chóng mà không cần máy chủ SMTP riêng.

---

## 6. Toàn bộ SQL DDL hoàn chỉnh (Cloudflare D1 / SQLite)

```sql
PRAGMA foreign_keys = ON;

-- 1. USERS (Admin / Staff)
CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  email_verified  INTEGER NOT NULL DEFAULT 0,
  image           TEXT,
  role            TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);

-- 2. SESSIONS (Better Auth Session Management)
CREATE TABLE IF NOT EXISTS sessions (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token       TEXT NOT NULL UNIQUE,
  expires_at  INTEGER NOT NULL,
  ip_address  TEXT,
  user_agent  TEXT,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);

-- 3. ACCOUNTS (Better Auth Password & OAuth Credentials)
CREATE TABLE IF NOT EXISTS accounts (
  id                      TEXT PRIMARY KEY,
  user_id                 TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id              TEXT NOT NULL,
  provider_id             TEXT NOT NULL,
  password                TEXT,
  created_at              INTEGER NOT NULL,
  updated_at              INTEGER NOT NULL
);

-- 4. VERIFICATIONS (Tokens xác thực & OTP Tra cứu vé)
CREATE TABLE IF NOT EXISTS verifications (
  id          TEXT PRIMARY KEY,
  identifier  TEXT NOT NULL,
  value       TEXT NOT NULL,
  expires_at  INTEGER NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_verifications_identifier ON verifications(identifier);

-- 5. EVENTS (Quản trị sự kiện & Sức chứa)
CREATE TABLE IF NOT EXISTS events (
  id                    TEXT PRIMARY KEY,
  title                 TEXT NOT NULL,
  slug                  TEXT NOT NULL UNIQUE,
  description           TEXT,
  location              TEXT NOT NULL,
  start_time            INTEGER NOT NULL,
  end_time              INTEGER NOT NULL CHECK (end_time > start_time),
  max_capacity          INTEGER NOT NULL CHECK (max_capacity >= 1),
  current_registrations INTEGER NOT NULL DEFAULT 0 CHECK (current_registrations >= 0),
  status                TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled', 'completed')),
  created_by            TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at            INTEGER NOT NULL,
  updated_at            INTEGER NOT NULL,
  CONSTRAINT check_capacity_limit CHECK (current_registrations <= max_capacity)
);
CREATE INDEX IF NOT EXISTS idx_events_status_start_time ON events(status, start_time);

-- 6. REGISTRATIONS (Thông tin vé & Trạng thái Check-in)
CREATE TABLE IF NOT EXISTS registrations (
  id              TEXT PRIMARY KEY,
  event_id        TEXT NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  attendee_name   TEXT NOT NULL,
  attendee_email  TEXT NOT NULL,
  attendee_phone  TEXT,
  ticket_code     TEXT NOT NULL UNIQUE,
  qr_token_hash   TEXT NOT NULL UNIQUE,
  status          TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'checked_in', 'cancelled')),
  checked_in_at   INTEGER,
  checked_in_by   TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  CONSTRAINT check_checkin_consistency CHECK (
    (status = 'checked_in' AND checked_in_at IS NOT NULL) OR
    (status != 'checked_in' AND checked_in_at IS NULL)
  )
);
-- Partial Index: Cho phép người dùng đăng ký lại sau khi hủy vé
CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_active_email
  ON registrations(event_id, attendee_email)
  WHERE status != 'cancelled';
CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_qr_token_hash ON registrations(qr_token_hash);
CREATE INDEX IF NOT EXISTS idx_registrations_lookup_email ON registrations(attendee_email);

-- 7. CHECKIN_LOGS (Nhật ký phục vụ Đối soát & Analytics Recharts)
CREATE TABLE IF NOT EXISTS checkin_logs (
  id              TEXT PRIMARY KEY,
  event_id        TEXT NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  registration_id TEXT REFERENCES registrations(id) ON DELETE SET NULL,
  scanned_hash    TEXT NOT NULL,
  staff_id        TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  scan_result     TEXT NOT NULL CHECK (scan_result IN ('success', 'already_used', 'invalid_token', 'event_mismatch')),
  scanned_at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_checkin_logs_event_time ON checkin_logs(event_id, scanned_at);
```
