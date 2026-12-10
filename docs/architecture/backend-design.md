# Thiết kế Chi tiết Backend, Database & Registration

**Công nghệ:** Cloudflare Workers, Hono, Cloudflare D1, Drizzle ORM, Zod, Better Auth, Brevo

---

## 1. Cách sử dụng Cloudflare D1 trong dự án

### 1.1 Bản chất kiến trúc của Cloudflare D1

Cloudflare D1 là cơ sở dữ liệu quan hệ SQL Serverless phân tán xây dựng trên nhân **SQLite**:

- **Không tốn tài nguyên duy trì kết nối:** Không sử dụng kết nối TCP Socket liên tục như MySQL/PostgreSQL truyền thống, loại bỏ hoàn toàn bài toán phức tạp về hồ chứa kết nối trong môi trường Serverless.
- **Truy cập qua binding:** Worker gọi D1 qua `env.DB`; database có vị trí thực thi riêng. Binding không loại bỏ độ trễ mạng hay thời gian truy vấn. Xem [D1 data location](https://developers.cloudflare.com/d1/configuration/data-location/) và [D1 binding API](https://developers.cloudflare.com/d1/worker-api/d1-database/).
- **Tách biệt Tính toán và Lưu trữ:**
  - Worker chạy phân tán tại hơn 300 trạm Edge trên toàn cầu.
  - Dữ liệu D1 được đặt tại một Primary Region cố định.
  - Thao tác ghi luôn chuyển về Primary Region; thao tác đọc có thể tận dụng bản sao để giảm độ trễ.

---

### 1.2 Cấu hình Binding trong `wrangler.json`

Đoạn rút gọn dưới minh họa binding local trong `wrangler.json`, không phải đích
remote. Cấu hình thực và `env.production` thuộc [Wrangler](../../wrangler.json);
quy trình chọn đích thuộc [setup](../development/setup.md#environment-and-secrets).

```json
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "edge-event-platform",
  "main": "./src/worker/index.ts",
  "compatibility_date": "2025-10-08",
  "compatibility_flags": ["nodejs_compat"],
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "edge-event-db",
      "database_id": "00000000-0000-0000-0000-000000000000",
      "migrations_dir": "drizzle"
    }
  ]
}
```

- **Local Development:** Wrangler tự động tạo file SQLite ảo tại `.wrangler/state/v3/d1`. Cả nhóm phát triển và kiểm thử offline hoàn toàn mà không cần tài khoản Cloudflare hay kết nối mạng.
- **Remote Production:** Worker kết nối với D1 thật trên nền tảng đám mây thông qua `database_id` được cấp quyền.

---

### 1.3 Sinh kiểu dữ liệu tự động

Chạy lệnh có sẵn trong dự án:

```bash
pnpm cf-typegen
```

Lệnh này tự động cập nhật file `worker-configuration.d.ts`, cung cấp interface type-safe:

```typescript
interface Env {
  DB: D1Database;
  BREVO_API_KEY: string;
  BREVO_FROM_EMAIL: string;
}
```

---

### 1.4 Sử dụng D1 trong Hono API

Trong Hono, ngữ cảnh `c.env.DB` đại diện cho đối tượng `D1Database`:

```typescript
import { Hono } from "hono";

export type AppContext = {
  Bindings: Env;
};

const app = new Hono<AppContext>();

// Endpoint kiểm tra kết nối D1
app.get("/api/health/db", async (c) => {
  const result = await c.env.DB.prepare("SELECT 1 AS is_alive").first();
  return c.json({ status: "healthy", d1: result });
});
```

---

## 2. Drizzle ORM và Migration Workflow

### 2.1 Tại sao chọn Drizzle ORM?

1. **Trọng lượng siêu nhẹ:** Drizzle chỉ đóng vai trò là Query Builder sinh mã SQL thuần, không chứa engine cồng kềnh, tương thích hoàn hảo với giới hạn bộ nhớ 128MB của Cloudflare Workers.
2. **Type-Safety 100%:** Kiểm tra kiểu dữ liệu tĩnh tại thời điểm biên dịch (Compile-time).
3. **Hỗ trợ Native D1:** Package `drizzle-orm/d1` tối ưu trực tiếp cho API của D1.

---

### 2.2 Cấu hình Drizzle Kit (`drizzle.config.ts`)

Tạo file `drizzle.config.ts` tại thư mục gốc của repository:

```typescript
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/worker/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  driver: "d1-http",
});
```

---

### 2.3 Khởi tạo Drizzle Client trong Worker (`src/worker/db/index.ts`)

```typescript
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export function getDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

export type AppDatabase = ReturnType<typeof getDb>;
```

---

### 2.4 Quy trình Migration

Toàn bộ quy trình thay đổi schema tuân theo 4 bước khép kín kiểm soát bằng Git:

```mermaid
flowchart LR
    A["1. Sửa schema.ts (TypeScript)"] --> B["2. pnpm db:generate"]
    B --> C["Tạo file drizzle/000x_xxx.sql"]
    C --> D["3. pnpm db:migrate:local"]
    D --> E["4. Review PR & pnpm db:migrate:remote"]
```

#### Scripts bổ sung vào `package.json`:

```json
{
  "scripts": {
    "db:generate": "drizzle-kit generate",
    "db:migrate:local": "wrangler d1 migrations apply edge-event-db --local",
    "db:migrate:remote": "wrangler d1 migrations apply DB --config wrangler.json --env production --remote",
    "db:studio": "drizzle-kit studio"
  }
}
```

- **Bước 1:** Định nghĩa/chỉnh sửa bảng tại `src/worker/db/schema.ts`.
- **Bước 2:** Chạy `pnpm db:generate`. Drizzle Kit tự động so sánh mã TypeScript và sinh ra file SQL migration trong thư mục `drizzle/`.
- **Bước 3:** Chạy `pnpm db:migrate:local` để áp dụng cấu trúc mới vào SQLite ảo trên máy dev.
- **Bước 4:** Cả nhóm review file `.sql` trong Pull Request. Khi deploy production, chạy `pnpm db:migrate:remote`.

---

## 3. Các Constraints & Indexes toàn vẹn dữ liệu

Mọi ràng buộc toàn vẹn phải được thực thi tại tầng **Database Engine (Cloudflare D1 / SQLite)**, không phó thác hoàn toàn cho code ứng dụng.

```
┌─────────────────────────────────────────────────────────────┐
│                      ỨNG DỤNG (HONO API)                     │
│               - Zod Schema Request Validation               │
│               - Chuẩn hóa email: trim().toLowerCase()       │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                     DATABASE ENGINE (D1)                    │
│  - Foreign Keys: RESTRICT ngăn chặn xóa cứng dữ liệu lịch sử │
│  - Partial Unique Index: Cho phép đăng ký lại sau khi hủy   │
│  - Check Constraints: Khóa cứng sức chứa & tính nhất quán   │
│  - Atomic Conditional Update: Chống Race Condition          │
└─────────────────────────────────────────────────────────────┘
```

---

### 3.1 Khóa ngoại & Chính sách Lưu trữ Lịch sử

_Bắt buộc kích hoạt khóa ngoại:_ `PRAGMA foreign_keys = ON;`

| Bảng nguồn      | Cột khóa ngoại    | Tham chiếu đến      | Hành vi khi bản ghi cha bị xóa | Lý do kiến trúc                                                 |
| :-------------- | :---------------- | :------------------ | :----------------------------- | :-------------------------------------------------------------- |
| `sessions`      | `user_id`         | `users(id)`         | `ON DELETE CASCADE`            | Xóa tài khoản nội bộ thì hủy toàn bộ phiên làm việc.            |
| `accounts`      | `user_id`         | `users(id)`         | `ON DELETE CASCADE`            | Xóa tài khoản nội bộ thì dọn dẹp bảng thông tin mật khẩu.       |
| `events`        | `created_by`      | `users(id)`         | `ON DELETE SET NULL`           | Admin tạo sự kiện nghỉ việc thì sự kiện vẫn tồn tại.            |
| `registrations` | `event_id`        | `events(id)`        | **`ON DELETE RESTRICT`**       | **Chặn xóa cứng sự kiện** nếu đã có người đăng ký.              |
| `registrations` | `checked_in_by`   | `users(id)`         | `ON DELETE SET NULL`           | Nhân viên quét vé nghỉ việc thì lịch sử check-in vẫn còn.       |
| `checkin_logs`  | `event_id`        | `events(id)`        | **`ON DELETE RESTRICT`**       | **Chặn xóa cứng sự kiện** nếu đã phát sinh lịch sử quét.        |
| `checkin_logs`  | `registration_id` | `registrations(id)` | `ON DELETE SET NULL`           | Xóa vật lý vé thì FK log thành NULL; cancellation không đổi FK. |
| `checkin_logs`  | `staff_id`        | `users(id)`         | **`ON DELETE RESTRICT`**       | Chặn xóa nhân viên khi đang có log soát vé.                     |

> Bảng trên mô tả FK khi xóa vật lý, không phải API soft delete. Các FK của
> `event_staff` và phân biệt cancellation/soft delete/physical delete thuộc
> [schema và chính sách lịch sử](database-schema.md#45-chính-sách-lưu-lịch-sử-cancellation-soft-delete-và-physical-delete).

---

### 3.2 Ràng buộc duy nhất & Partial Unique Index

1. **Partial Unique Index — Đăng ký lại sau khi Hủy:**

   ```sql
   CREATE UNIQUE INDEX idx_registrations_active_email
   ON registrations(event_id, attendee_email)
   WHERE status != 'cancelled';
   ```

   - **Giải quyết triệt để:** Nếu dùng Unique thông thường, khi Attendee hủy vé (`status = 'cancelled'`), email của họ vẫn chiếm giữ khóa khiến họ không thể đăng ký lại. Với Partial Index, điều kiện duy nhất chỉ áp dụng cho vé `confirmed` hoặc `checked_in`. Khi vé cũ đã `cancelled`, người dùng hoàn toàn có thể đăng ký vé mới!

2. **`UNIQUE(qr_token_hash)`:** Đảm bảo không bao giờ tồn tại hai vé trùng mã QR hash trong toàn hệ thống.
3. **`UNIQUE(ticket_code)`:** Mã nhập tay ngắn (vd: `EVT-9K2A1`) là duy nhất để hỗ trợ tra cứu.
4. **`UNIQUE(slug)`:** Đường dẫn URL sự kiện là duy nhất.
5. **`UNIQUE(email)`:** Tài khoản Admin/Staff có email duy nhất.

---

### 3.3 Ràng buộc kiểm tra nghiệp vụ

1. **Khóa cứng giới hạn Sức chứa:**

   ```sql
   CONSTRAINT check_capacity_limit CHECK (current_registrations <= max_capacity)
   ```

   _Ngăn chặn tuyệt đối mọi lỗi code làm tăng số lượng đăng ký vượt quá sức chứa tối đa của sự kiện._

2. **Nhất quán trạng thái Check-in:**

   ```sql
   CONSTRAINT check_checkin_consistency CHECK (
     (status = 'checked_in' AND checked_in_at IS NOT NULL) OR
     (status != 'checked_in' AND checked_in_at IS NULL)
   )
   ```

   _Đảm bảo không bao giờ có dữ liệu mâu thuẫn: có trạng thái `checked_in` mà không có timestamp hoặc ngược lại._

3. **Kiểm tra khoảng thời gian và số dương:**
   `CHECK (end_time > start_time)` và `CHECK (max_capacity >= 1 AND current_registrations >= 0)`.

---

### 3.4 Chỉ mục tối ưu hóa hiệu năng

| Tên Index                         | Bảng & Cột                                | Mục đích tối ưu                                                                                                                               |
| :-------------------------------- | :---------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| `idx_registrations_qr_token_hash` | `registrations(qr_token_hash)` _(UNIQUE)_ | **Phục vụ Check-in (Member 3):** Tra cứu bằng index duy nhất thay vì quét toàn bảng. Độ trễ thực tế cần đo với workload và môi trường cụ thể. |
| `idx_checkin_logs_event_time`     | `checkin_logs(event_id, scanned_at)`      | **Phục vụ Analytics (Member 4):** Gom nhóm dữ liệu theo khung thời gian (Time-series) để vẽ biểu đồ Recharts mà không phải quét toàn bộ bảng. |
| `idx_events_status_start_time`    | `events(status, start_time)`              | Tối ưu trang chủ lọc danh sách sự kiện mở (`published`) theo ngày diễn ra.                                                                    |
| `idx_sessions_token`              | `sessions(token)` _(UNIQUE)_              | Xác thực phiên làm việc nội bộ của Admin/Staff mỗi request.                                                                                   |

---

## 4. Thiết kế Hệ thống API & Xác thực (API Contracts & Authentication)

Toàn bộ hợp đồng dữ liệu được định nghĩa bằng **Zod Schema** đặt tại `src/shared/schemas/` để Frontend React và Backend Worker dùng chung một nguồn sự thật (Single Source of Truth).

---

### 4.1 Kiến trúc Xác thực & Phân quyền (Authentication & Authorization - Better Auth)

Dự án áp dụng thư viện **Better Auth** với D1/Drizzle Adapter chạy trên runtime Cloudflare Workers nhằm bảo đảm tính an toàn, bảo mật cao và tương thích chuẩn Edge Computing.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       MÔ HÌNH PHÂN QUYỀN TRONG MVP                          │
├────────────────────────────────┬────────────────────────────────────────────┤
│   ATTENDEE (Người tham gia)   │       ADMIN / STAFF (Nội bộ hệ thống)      │
├────────────────────────────────┼────────────────────────────────────────────┤
│ • Không cần tài khoản / login  │ • Đăng nhập Email + Mật khẩu (Better Auth) │
│ • Đăng ký sự kiện công khai    │ • Quản lý phiên qua bảng `sessions`        │
│ • Nhận Secret Claim Link       │ • Lưu cookie HttpOnly `better-auth.session`│
│ • Xem vé an toàn (F5 không mất)│ • Phân quyền: role = 'admin' | 'staff'     │
└────────────────────────────────┴────────────────────────────────────────────┘
```

#### Nguyên tắc cốt lõi:

1. **Phạm vi tài khoản trong MVP:**
   - Người tham gia (**Attendee**) không cần đăng nhập hay nhận OTP để giảm thiểu ma sát trải nghiệm và tránh mở rộng phức tạp hệ thống auth.
   - Bảng `users` chỉ phục vụ tài khoản nội bộ: **Admin** (Quản trị sự kiện, nhân sự, số liệu) và **Staff** (Soát vé tại cổng).
2. **Quản lý Phiên làm việc (Session Management):**
   - Sử dụng cơ chế Database Session lưu tại bảng `sessions`.
   - Token phiên ngẫu nhiên được gửi về Client qua **HttpOnly Cookie** (`SameSite=Lax`, `Secure`, `Path=/`) hoặc header `Authorization: Bearer <token>`, ngăn chặn hoàn toàn tấn công XSS đánh cắp phiên.
3. **Phân quyền do Server làm chủ (Server-Controlled Roles):**
   - Trường `role` trong bảng `users` được kiểm soát hoàn toàn bởi Server (`input: false` từ phía client thông thường).
   - Database bảo vệ bằng ràng buộc: `CONSTRAINT check_user_role CHECK (role IN ('admin', 'staff'))`. Client không bao giờ được phép tự truyền quyền `admin` khi đăng ký.
4. **Khởi tạo Tài khoản Admin Đầu tiên (Bootstrapping):**
   - Local fixture nằm trong `scripts/fixtures/local-d1-seed.sql`, không áp dụng lên remote. Quy trình khởi tạo admin production bằng Better Auth được mô tả tại [development setup](../development/setup.md#api-documentation-and-production-bootstrap).
   - Hệ thống **tắt hoàn toàn tính năng đăng ký công khai (Public Sign-up)** cho tài khoản quản trị. Tài khoản Staff mới chỉ có thể được tạo bởi Admin đã đăng nhập.

#### Hiện thực hóa Better Auth trên Cloudflare Workers (`src/worker/auth.ts`):

Do Cloudflare Workers truyền D1 binding theo từng request qua biến môi trường (`env`), Better Auth được khởi tạo theo mẫu thiết kế **Request-Scoped Factory (`createAuth(env)`)**:

```typescript
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { bearer } from "better-auth/plugins";
import { getDb } from "./db";
import * as schema from "./db/schema";

export function createAuth(env: Env) {
  const db = getDb(env.DB);
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
      },
    }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    emailAndPassword: { enabled: true, requireEmailVerification: false },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "staff",
          input: false,
        },
      },
    },
    plugins: [bearer()],
  });
}
```

Toàn bộ endpoint xác thực được mount tự động vào Hono (`src/worker/index.ts`):

```typescript
app.all("/api/auth/*", async (c) => {
  const auth = createAuth(c.env);
  return auth.handler(c.req.raw);
});
```

---

### 4.2 Zod Schemas Dùng chung (`src/shared/schemas/`)

#### File: `src/shared/schemas/auth.ts`

```typescript
import { z } from "zod";

// Schema đăng nhập Admin/Staff
export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không đúng định dạng"),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự"),
});
export type SignInInput = z.infer<typeof signInSchema>;

// Schema cấp tài khoản Staff (Chỉ Admin được gọi)
export const createStaffSchema = z.object({
  name: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(50),
  email: z.string().trim().toLowerCase().email("Email không đúng định dạng"),
  password: z.string().min(8, "Mật khẩu ban đầu tối thiểu 8 ký tự"),
  role: z.literal("staff").default("staff"),
});
export type CreateStaffInput = z.infer<typeof createStaffSchema>;

// Schema đổi mật khẩu
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại"),
    newPassword: z.string().min(8, "Mật khẩu mới tối thiểu 8 ký tự"),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "Mật khẩu mới không được trùng với mật khẩu hiện tại",
    path: ["newPassword"],
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
```

#### File: `src/shared/schemas/event.ts`

[Shared event schemas](../../src/shared/schemas/event.ts) own create/update input
constraints. Create requires title, location, start/end timestamps and capacity;
slug is optional and imageUrl is optional/nullable. See the Admin event contract
below for slug generation and the shared cover policy.

#### File: `src/shared/schemas/registration.ts`

```typescript
import { z } from "zod";

export const registerEventSchema = z.object({
  attendeeName: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(50),
  attendeeEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Email không đúng định dạng"),
  attendeePhone: z
    .string()
    .regex(/^[0-9+ ]{8,15}$/, "Số điện thoại không hợp lệ")
    .optional(),
});

export type RegisterEventInput = z.infer<typeof registerEventSchema>;
```

#### Schema check-in

[Schema dùng chung](../../src/shared/schemas/checkin.ts) kiểm tra `eventId`
không rỗng và `rawToken` đúng 40 ký tự, gồm tiền tố `tkn_` và UUID v4 chữ thường.
API trả `400 VALIDATION_ERROR` cho token sai định dạng trước bước băm và tra cứu.

---

### 4.3 Danh sách các API Xác thực

Các endpoint xác thực được Better Auth quản lý dưới prefix `/api/auth/*` kết hợp với các route quản trị nhân viên:

#### [PUBLIC] `POST /api/auth/sign-in/email`

- **Mô tả:** Đăng nhập vào hệ thống dành cho Admin và Staff.
- **Request Body:** `{ email, password }`, chuyển trực tiếp cho Better Auth.
- **Xử lý:** Better Auth xác minh password hash, tạo session và trả cookie/header
  của thư viện. Backend không chuyển đổi response auth sang error contract nghiệp vụ.
- **Response (200 OK):** Ví dụ rút gọn của HTTP API (không phải wrapper của client SDK):

```json
{
  "redirect": false,
  "token": "example-session-token",
  "user": {
    "id": "usr_admin_01",
    "name": "Local Admin",
    "email": "admin@example.com",
    "role": "admin"
  }
}
```

Response còn có các trường user do Better Auth quản lý; `url` chỉ có khi dùng
callback URL. `Set-Cookie` do thư viện quyết định theo môi trường. Dùng `token`
cho Swagger bearerAuth; không chép token thật vào tài liệu/log.

---

#### [AUTHENTICATED] `POST /api/auth/sign-out`

- **Mô tả:** Đăng xuất khỏi hệ thống.
- **Xử lý:** Hủy bản ghi phiên hiện tại trong CSDL (`DELETE FROM sessions WHERE token = ?`), xóa Cookie `better-auth.session_token`.
- **Response (200 OK):** `{"success": true}` (contract riêng của Better Auth)

---

#### [AUTHENTICATED] `GET /api/auth/get-session`

- **Mô tả:** Trả về thông tin danh tính và vai trò (`role`) của người dùng đang đăng nhập. Dùng cho Frontend React khởi tạo trạng thái Auth khi tải trang hoặc F5.
- **Không có phiên:** Better Auth có thể trả `200` với body `null`; middleware nghiệp vụ vẫn trả `401 UNAUTHENTICATED` khi route yêu cầu đăng nhập.
- **Response (200 OK):**

```json
{
  "user": {
    "id": "usr_staff_01",
    "name": "Nhân viên Soát vé A",
    "email": "staff@example.com",
    "role": "staff"
  },
  "session": {
    "id": "ses_81726354",
    "expiresAt": "2026-11-13T00:00:00.000Z"
  }
}
```

---

#### [ADMIN ONLY] `POST /api/admin/staff`

- **Mô tả:** Quản trị viên cấp tài khoản mới cho Nhân viên soát vé (Staff).
- **Quyền yêu cầu:** Session có `role === 'admin'`.
- **Request Body:** Khớp với `createStaffSchema` (`{ name, email, password, role: "staff" }`).
- **Xử lý:**
  1. Kiểm tra email chưa tồn tại trong `users`.
  2. Băm mật khẩu bằng hàm băm bảo mật.
  3. Tạo bản ghi `users` với `role = 'staff'`.
  4. Tạo bản ghi `accounts` với `accountId = user.id`, `providerId = 'credential'`.
- **Response (201 Created):** Trả về thông tin nhân viên vừa tạo (không bao gồm mật khẩu).

---

#### [ADMIN ONLY] `GET /api/admin/staff`

- **Mô tả:** Xem danh sách toàn bộ nhân viên soát vé trong hệ thống và trạng thái hoạt động.

---

#### [AUTHENTICATED] `POST /api/auth/change-password`

- **Mô tả:** Đổi mật khẩu tài khoản nội bộ (Admin/Staff).
- **Request Body:** Khớp với `changePasswordSchema` (`{ currentPassword, newPassword }`).

---

### 4.4 Middlewares Xác thực & Phân quyền

`authMiddleware` gọi Better Auth `getSession` để xác minh cookie hoặc bearer
session, rồi gắn user/session vào context. `requireRole` kiểm tra quyền ở server.
Xem [implementation middleware](../../src/worker/middlewares/auth.ts); không tự
đọc cookie hoặc truy vấn sessions thay Better Auth. Thiếu phiên trả
`401 UNAUTHENTICATED`, thiếu quyền trả `403 FORBIDDEN` theo error contract bên dưới.

- **Quy tắc bảo vệ endpoint:**
  - `POST /api/admin/events`, `PATCH /api/admin/events/:id`: Áp dụng `authMiddleware` + `requireRole(["admin"])`.
  - `POST /api/admin/staff`: Áp dụng `authMiddleware` + `requireRole(["admin"])`.
  - `POST /api/check-in`: Áp dụng `authMiddleware` + `requireRole(["admin", "staff"])`. `staffId` trong log kiểm toán được lấy trực tiếp từ `c.get("user").id`, **tuyệt đối không tin ID client tự truyền lên** (Loại bỏ hoàn toàn trường `staffId` khỏi Request Body nhằm ngăn ngừa nguy cơ giả mạo định danh nhân viên).

---

### 4.5 Danh sách Endpoints Nghiệp vụ Sự kiện & Đăng ký

Các response nghiệp vụ trả payload trực tiếp, không có envelope `success/data`. [Shared DTOs](../../src/shared/types/api.ts) là contract TypeScript:
`RegistrationData` cho phát hành vé, `TicketClaimData` cho xem lại vé. Hai router
kiểm tra payload với `satisfies`; Swagger tại `/api/docs` mô tả hai response schema
trong `/api/openapi.json`. Token trong ví dụ dưới đây chỉ là dữ liệu minh họa.

#### Contract request/response và lỗi

Request JSON giữ dạng phẳng. JSON hỏng trả `400 INVALID_JSON`; validation trả
`400 VALIDATION_ERROR`. Tên/email ở schema do app quản lý được trim trước
validation; password được giữ nguyên. Các resource trả object trực tiếp; danh sách
staff trả array. Tạo mới dùng `201`; client kiểm tra HTTP status/`response.ok`.
`GET /api/` và health success giữ contract riêng hiện có.

Mọi lỗi nghiệp vụ (kể cả middleware, API 404 và D1 health) dùng `application/json`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Dữ liệu không hợp lệ",
    "details": [
      { "path": "attendeeEmail", "message": "Email không đúng định dạng" }
    ]
  }
}
```

`details` chỉ dành cho validation, gồm path/message, không chứa input hay cấu trúc
Zod nội bộ. Client xử lý theo code, không parse message. Shared DTO `ApiErrorResponse`
và `ApiErrorCode` là nguồn danh mục code; Swagger mô tả schema tương ứng.

| HTTP | Code                                                                                                             |
| ---- | ---------------------------------------------------------------------------------------------------------------- |
| 400  | `INVALID_JSON`, `VALIDATION_ERROR`, `BAD_REQUEST`, `TICKET_EVENT_MISMATCH`, `TICKET_CANCELLED`, `EVENT_NOT_OPEN` |
| 401  | `UNAUTHENTICATED`                                                                                                |
| 403  | `FORBIDDEN`                                                                                                      |
| 404  | `NOT_FOUND`, `TICKET_INVALID`                                                                                    |
| 409  | `CONFLICT`, `EVENT_FULL`, `REGISTRATION_EXISTS`, `TICKET_ALREADY_USED`                                           |
| 500  | `INTERNAL_ERROR`                                                                                                 |

Check-in dùng `error.code` thay `scanResult` ở HTTP response lỗi; enum audit trong
D1 giữ nguyên. Chỉ constraint đã nhận diện chính xác mới thành lỗi nghiệp vụ;
lỗi DB khác trả 500 an toàn, không lộ SQL/stack/credentials. `/api/auth/*` giữ
response của Better Auth (thường `{ code, message }` khi lỗi); guard public signup
trả `403 EMAIL_PASSWORD_SIGN_UP_DISABLED`, bootstrap nội bộ vẫn được phép.

#### [PUBLIC] `GET /api/events`

- **Mô tả:** Lấy danh sách sự kiện mở đăng ký (`status = 'published'`).
- **Query:** `?page=1&limit=10&q=...&time=all|upcoming|ongoing|past`. `q` tìm literal tên/địa điểm (trim, tối đa 100 ký tự). Lọc trước khi đếm/phân trang bằng `instr(lower(column), lower(q))`; `%`, `_`, `\` là ký tự thường và mọi giá trị được bind. Giữ hành vi phân biệt hoa/thường của SQLite: không phân biệt ASCII, phân biệt ký tự ngoài ASCII. Không tạo pattern `LIKE` để tránh [giới hạn 50 byte của D1](https://developers.cloudflare.com/d1/platform/limits/). Filter không hợp lệ trả `400`. Mặc định giữ thứ tự start giảm dần; upcoming/ongoing tăng dần.
- **Response (200 OK):**

```json
{
  "events": [
    {
      "id": "evt_cloud_2026",
      "title": "Cloud Computing Summit 2026",
      "slug": "cloud-summit-2026",
      "location": "Hội trường Hall A",
      "startTime": 1794686400000,
      "endTime": 1794700800000,
      "maxCapacity": 200,
      "currentRegistrations": 145,
      "remainingSpots": 55,
      "isFull": false
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

---

#### [PUBLIC] `GET /api/events/:slug`

- **Mô tả:** Xem chi tiết sự kiện theo đường dẫn thân thiện.
- **Response (200 OK):** Thông tin sự kiện và số chỗ còn lại (`maxCapacity - currentRegistrations`).

---

#### [PUBLIC] `POST /api/events/:id/register`

- **Request Body:** Khớp với `registerEventSchema`.
- **Thuật toán:** Chuẩn hóa input, sinh mã vé và opaque token, lưu SHA-256 của
  token. Tạo registration và tăng capacity trong cùng một D1 batch transaction;
  xem [quy tắc nguyên tử](database-schema.md#41-đảm-bảo-tính-nguyên-tử-khi-giữ-chỗ-và-tạo-đăng-ký).
  Event không tồn tại trả `404`, không `published` hoặc `endTime <= now` trả
  `400 EVENT_NOT_OPEN` (điều kiện kiểm tra ngay trong INSERT), hết chỗ hoặc trùng
  active email trả `409`. Email được gửi sau khi transaction commit; các giá trị
  người dùng được escape trước khi nội suy HTML. Email có cả HTML inline/table và
  plain text, lịch bắt đầu–kết thúc theo giờ Việt Nam, địa điểm, mã vé, CTA và link
  dự phòng. Email dùng màu, card và nhận diện như app; font Raleway tùy chọn tải
  từ `/fonts/` cùng origin của claim URL, không kèm token hay credential. Client
  chặn web font dùng Arial/Helvetica. Không nhúng QR, ảnh/asset bên thứ ba hay
  tracking. Trang xác nhận không
  khẳng định email đã giao vì response đăng ký không cung cấp trạng thái giao.

- **Response (201 Created):**

```json
{
  "registrationId": "reg_example",
  "ticketCode": "EVT-9K2A1",
  "rawToken": "tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca",
  "claimUrl": "https://event.platform/ticket/EVT-9K2A1?token=tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca",
  "attendeeName": "Nguyễn Văn A",
  "attendeeEmail": "attendee@example.test",
  "eventTitle": "Cloud Computing Summit 2026",
  "startTime": 1794686400000
}
```

---

#### [PUBLIC] `GET /api/tickets/:ticketCode?token=tkn_...` (Xem lại Vé Cá nhân)

- **Mô tả:** Tra cứu vé công khai mà **không cần đăng nhập tài khoản**.
- **Xử lý:** Băm SHA-256 chuỗi `token` trên URL đối chiếu với `qr_token_hash` trong CSDL.
- Đăng ký mô phỏng trong seed chỉ dùng cho thống kê. Các bản ghi này trả về
  lỗi vé không hợp lệ khi tra cứu hoặc quét và không thể hủy qua API công khai.
- **Response (200):** `TicketClaimData`, chứa `id`,
  `ticketCode`, `attendeeName`, `attendeeEmail`, `status`, `checkedInAt`, `createdAt`,
  `qrToken` và object `event` (`id`, `title`, `slug`, `location`, `startTime`,
  `endTime`, `status`). `checkedInAt` có thể là `null`. Token để vẽ QR ở response
  này là `qrToken`; `rawToken` và `claimUrl` thuộc response đăng ký ban đầu.
- **Ý nghĩa:** Người dùng mở link từ email, **bấm F5 bao nhiêu lần cũng không mất vé** vì token luôn nằm trên URL. Client dùng token này để tự vẽ mã QR bằng thư viện `qr`.

---

#### [PUBLIC] `POST /api/events/:id/cancel-registration` (Hủy đăng ký an toàn)

- **Request Body:** `{ attendeeEmail: string, ticketCode: string }`
- **Response thành công:** `204 No Content`, không có body; không gọi `response.json()` khi status là `204`.
- **Thuật toán:** Giảm capacity và hủy vé trong cùng batch, chỉ áp dụng cho vé
  `confirmed` khớp email/mã vé/sự kiện. Xem [quy tắc nguyên tử](database-schema.md#41-đảm-bảo-tính-nguyên-tử-khi-giữ-chỗ-và-tạo-đăng-ký).

---

### 4.5 Nhóm API Quản trị Viên (Admin Endpoints)

Toàn bộ các API quản trị được gom về router riêng `/api/admin` và bảo vệ nghiêm ngặt bởi `authMiddleware` + `requireRole(["admin"])`.

#### [ADMIN] `GET /api/admin/events`

- **Mô tả:** Xem sự kiện chưa xoá ở mọi trạng thái. Dùng `status=deleted` để tra cứu sự kiện đã xoá.
- **Query params:** `?status=all|draft|published|completed|cancelled|deleted&page=1&limit=10&q=...`. Tìm literal tên/địa điểm; status hoặc q không hợp lệ trả `400`.
- **Response:** Trả về danh sách sự kiện kèm thông tin phân trang chuẩn `{ events: [...], pagination: { ... } }`.

#### [ADMIN] `POST /api/admin/events`

- **Mô tả:** Tạo sự kiện mới. `status` tùy chọn: `draft` (mặc định) hoặc
  `published` để công bố và mở đăng ký ngay. Trạng thái được ghi trong cùng một
  INSERT; không cần PATCH sau khi tạo. `completed`/`cancelled` hoặc giá trị khác
  trả `400 VALIDATION_ERROR` trước khi ghi dữ liệu.
- **Request Body:** Khớp với `createEventSchema`. `slug` có thể bỏ qua: backend trim
  tên, bỏ dấu tiếng Việt/đ/Đ, tạo kebab-case (fallback `su-kien`), thêm 12 ký tự
  UUID ngẫu nhiên. UNIQUE là trọng tài; tối đa 3 lượt chỉ retry lỗi trùng slug
  tự sinh. Slug explicit của client cũ được giữ; explicit trùng trả `409`.
  Lỗi DB khác vẫn là `500`, không bị đổi thành conflict.
- **Ảnh bìa:** `imageUrl` tùy chọn/null, HTTPS tối đa 2048 ký tự, không credential.
  PATCH `null` để xóa. Server chỉ lưu, không fetch/proxy. Public/Admin DTO trả
  `imageUrl`; dữ liệu cũ là null. Browser dùng no-referrer và fallback khi ảnh lỗi.

#### [ADMIN] `GET /api/admin/events/:id`

- **Mô tả:** Xem chi tiết một sự kiện theo ID bất kể trạng thái nào.

#### [ADMIN] `PATCH /api/admin/events/:id`

- **Mô tả:** Cập nhật thông tin sự kiện hoặc thay đổi trạng thái sự kiện (Ví dụ: từ `draft` sang `published`).
- **Request Body:** Khớp với `updateEventSchema`. Đổi title không tự đổi slug/link. PATCH slug explicit vẫn tương thích; UI không yêu cầu nhập slug.
- **Trạng thái cuối:** Event đã `cancelled` hoặc `completed` không được chuyển
  sang trạng thái khác, kể cả đi vòng qua `draft`.
- **Cập nhật đồng thời:** UPDATE kiểm tra trạng thái đã đọc trong cùng câu lệnh
  ghi; nếu trạng thái đã đổi thì trả `409` và yêu cầu tải lại. Response lấy từ
  `RETURNING` của chính UPDATE. CHECK thời gian trả `400`, CHECK sức chứa trả `409`.

#### [ADMIN] `DELETE /api/admin/events/:id`

- Soft delete sets `deletedAt` (Unix ms), preserves lifecycle status, registrations,
  assignments and audit logs. Repeated deletion returns the same event (`200`);
  an unknown ID returns `404`. No restore endpoint is provided.
- Public/Staff lists and event access exclude deleted events. Registration and
  check-in writes atomically require `deleted_at IS NULL`. Editing and changing
  assignments are blocked. Admin detail, registrations and analytics remain
  available; claimed tickets show the removed event without an active QR.
- Dashboard totals exclude deleted events and their registrations. The separate
  deleted filter is not a replacement for the `cancelled` lifecycle status.

#### [ADMIN] `GET /api/admin/events/:id/registrations`

- **Mô tả:** Xem danh sách vé người tham gia của sự kiện. Có `page`, `limit`, `q` (tên/email/mã vé, literal tối đa 100 ký tự) và `status=all|confirmed|checked_in|cancelled`. Filter trước count/pagination; filter sai trả `400`.
- **Response:** `{ registrations: [...], pagination: { ... } }`.

#### [ADMIN] `GET /api/admin/events/:id/analytics`

- **Mô tả:** **Endpoint cốt lõi bàn giao cho Member 4 (Dashboard & Recharts)**.
- **Dữ liệu trả về:**
  1. `summary`: Các chỉ số tổng quan (Sức chứa `totalCapacity`, Đã đăng ký `totalRegistrations`, Đã vào cổng `totalCheckedIn`, Quét lỗi `totalFailedScans`, Tỷ lệ tham dự `attendanceRate %`, Tỷ lệ lấp đầy `occupancyRate %`).
  2. `timeSeries`: Vận tốc check-in gom nhóm theo khung 15 phút (cho Line/Bar Chart).
  3. `scanResults`: Thống kê phân loại kết quả quét `success`, `already_used`, `invalid_token`, `event_mismatch` (cho Pie Chart).
- `timeSlot` giữ timestamp UTC; `formattedTime` hiển thị `HH:mm` theo
  `Asia/Ho_Chi_Minh`. Email xác nhận cũng hiển thị thời gian theo múi giờ này,
  độc lập với timezone của máy dev hoặc Worker runtime.

---

### Dashboard, phân công và không gian Staff

- **Admin GET `/api/admin/dashboard`:** `summary` gồm totalEvents,
  totalRegistrations (confirmed + checked_in), totalCheckedIn, totalStaff;
  `statusCounts` gồm đủ bốn trạng thái (kể cả 0). `upcoming` tối đa 5 published
  event chưa hết giờ, start tăng dần; `drafts` tối đa 5, updated giảm dần.
  `generatedAt` là thời điểm tạo response. Totals trên toàn dataset, không join
  làm nhân counts và không gọi analytics cho từng event. Đây là snapshot gần
  thời điểm tải; các truy vấn danh sách và tổng không phải một giao dịch realtime.
  `dailyActivity` luôn gồm 14 ngày liên tiếp, từ 13 ngày trước đến hôm nay theo
  UTC+7, tăng dần và điền 0 cho ngày trống. Mỗi dòng có `day` (epoch ms đầu ngày
  Việt Nam), `registrations` (tạo mới, gồm cả vé sau đó hủy), `checkins` (vé
  checked_in, nhóm theo checked_in_at). Chỉ đếm timestamp đến `generatedAt`;
  không tính dữ liệu tương lai. Tổng quan hiển thị hai biểu đồ hoạt động cùng
  thang đo và biểu đồ số sự kiện theo trạng thái, kèm bảng dữ liệu truy cập được.
- **Admin GET `/api/admin/events/:id/staff`:** array id/name/email/assignedAt;
  event thiếu trả 404, không credential/session/token.
- **Admin POST cùng path:** `{staffId}` phải là Staff thật và event tồn tại;
  assignedBy lấy từ session. 201 nếu mới/200 nếu đã có cặp. Nhiều–nhiều,
  thêm một người không thay roster; UNIQUE pair bảo vệ thao tác đồng thời.
- **Admin DELETE `/api/admin/events/:id/staff/:staffId`:** 204 idempotent,
  chỉ gỡ cặp, không xóa tài khoản hoặc lịch sử check-in. Gỡ và kiểm tra trạng thái
  sự kiện trong cùng D1 batch: thiếu sự kiện trả 404; đã xoá trả 409, kể cả khi
  xoá đồng thời. Cặp đã vắng ở sự kiện chưa xoá vẫn trả 204.
- **Staff/Admin GET `/api/staff/events`:** q/page/limit, Staff chỉ thấy published
  được giao; Admin thấy mọi published. DTO chỉ id/title/slug/imageUrl/location/
  startTime/endTime/status/maxCapacity/currentRegistrations/checkedIn, không PII
  người dự. `imageUrl` là URL HTTPS hoặc `null` nếu sự kiện chưa có ảnh bìa.
- **Staff/Admin GET `/api/staff/events/:id`:** cùng DTO; không published/thiếu
  trả 404, không được giao trả 403. Không dùng endpoint public để suy ra quyền.

Staff hiện hữu phải được Admin phân công trước khi dùng scanner. Migration không
ngầm cấp quyền toàn cục và không xóa audit cũ. Swagger/OpenAPI phản ánh các route này.

### 4.6 Endpoint Soát vé và Audit nguyên tử

#### [STAFF / ADMIN] `POST /api/check-in`

- **Mô tả:** Nhân viên quét mã QR tại cổng sự kiện để check-in và ghi log kiểm toán.
- **Bảo mật:** Yêu cầu quyền `admin` hoặc `staff`. Bắt buộc gửi kèm Cookie phiên `better-auth.session_token` hoặc Header `Authorization: Bearer <session_token>`.
- **Phân công:** Staff phải có cặp event_staff hiện tại; kiểm tra trước khi tra vé và trong UPDATE. Admin bypass. Quyền bị gỡ trả 403 trước diagnostic lookup; không tiêu thụ vé hay ghi success log.
- **Payload:** `{ rawToken: string, eventId: string }`
  _(Định danh `staffId` được trích xuất an toàn từ `c.get("user").id`, không nhận từ client để bảo đảm tính toàn vẹn của nhật ký kiểm toán)._
- **Thuật toán:**
  1. Gửi UPDATE có điều kiện và INSERT success audit log trong cùng
     `D1Database.batch()` transaction:

     ```sql
     UPDATE registrations
     SET status = 'checked_in', checked_in_at = ?, checked_in_by = ?, updated_at = ?
     WHERE qr_token_hash = ? AND status = 'confirmed' AND checked_in_at IS NULL
       AND event_id IN (SELECT id FROM events WHERE id = ? AND status = 'published')
       AND (? = 'admin' OR EXISTS (SELECT 1 FROM event_staff
         WHERE event_staff.event_id = registrations.event_id AND event_staff.staff_id = ?))
     RETURNING ticket_code AS ticketCode, attendee_name AS attendeeName;
     ```

     INSERT dùng `SELECT ... WHERE changes() = 1`, chỉ ghi success log khi UPDATE
     liền trước thực sự đổi trạng thái vé. Không chèn DML giữa hai statement.
     Nếu ghi log thất bại, D1 rollback cả UPDATE; vé vẫn dùng được.

  2. Phân nhánh sau batch:
     - Nếu UPDATE trả 1 dòng: vé và log đã commit cùng nhau, trả `200`.
     - Nếu UPDATE không trả dòng nào: truy vấn tìm lý do cụ thể.
       - Không tìm thấy sự kiện: trả `404 NOT_FOUND`, không ghi audit vì log cần khóa ngoại sự kiện.
       - Không tìm thấy hash: Ghi log `invalid_token` $\rightarrow$ Trả về `404 Not Found`.
       - Vé thuộc sự kiện khác: Ghi log `event_mismatch` $\rightarrow$ Trả về `400 Bad Request`.
       - Vé đã check-in trước đó: Ghi log `already_used` $\rightarrow$ Trả về `409 Conflict`.
       - Sự kiện đã đóng hoặc vé đã hủy: Ghi log `event_mismatch` / `invalid_token` $\rightarrow$ Trả về `400 Bad Request`.

---

## 5. Tổ chức dữ liệu phục vụ QR Check-in và Analytics

Thiết kế này được tối ưu sẵn làm giao diện bàn giao chuẩn mực cho **Member 3 (Check-in)** và **Member 4 (Analytics)**:

```mermaid
flowchart TD
    subgraph Member2["MEMBER 2 (Backend & Database)"]
        Reg["Lưu bảng registrations:<br/>- ticket_code: 'EVT-9K2A1'<br/>- qr_token_hash: SHA256(raw_token)<br/>- status: 'confirmed'"]
        Email["Gửi Secret Claim Link qua Brevo:<br/>https://app/ticket/EVT-xxx?token=tkn_xxx"]
    end

    subgraph Member3["MEMBER 3 (QR & Check-in Flow)"]
        Scan["Quét camera lấy raw_token"] --> ClientFilter{"Token đúng dạng tkn_UUID v4?"}
        ClientFilter -- "Không" --> RejectClient["Báo lỗi ngay tại Client<br/>(Không tốn request Worker)"]
        ClientFilter -- "Có" --> WorkerCheck["Gửi POST /api/check-in<br/>Payload: {rawToken, eventId}<br/>Kèm Auth Session Cookie"]
        WorkerCheck --> Step1Update["Bước 1: UPDATE vé có điều kiện<br/>WHERE qr_token_hash=? AND status='confirmed'<br/>AND event.status='published'"]
        Step1Update --> Step2Log["Bước 2: Phân loại theo changes<br/>changes=1 -> Log 'success'<br/>changes=0 -> Log 'already_used' / 'invalid'<br/>(staff_id trích xuất từ phiên)"]
    end

    subgraph Member4["MEMBER 4 (Analytics Dashboard)"]
        Step2Log --> Query["Truy vấn Recharts:<br/>- Biểu đồ lưu lượng thời gian (scanned_at)<br/>- Biểu đồ an ninh (scan_result)<br/>- Thống kê tỷ lệ tham dự"]
    end

    Reg --> Email
    Email --> Scan
```

---

### 5.1 Bàn giao cho Member 3 (QR Scanner & Check-in)

1. **Định dạng dữ liệu trong mã QR:**
   - Sử dụng định dạng có tiền tố: `tkn_xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`.
   - QR chỉ chứa token opaque. `crypto.randomUUID()` sinh UUID v4 bằng Web Crypto,
     còn D1 lưu SHA-256 để tra cứu. QR không chứa thông tin cá nhân hay ID sự kiện.
   - Scanner kiểm tra định dạng token trước khi gọi Worker. Server kiểm tra
     phiên, payload, hash, event và trạng thái vé. Check-in mở khi event
     `published`; ngày giờ bắt đầu và kết thúc chưa phải điều kiện trong API.

2. **Secret Claim Link:**
   - Mở `/ticket/:ticketCode?token=…` để tải vé từ API cùng origin. Với vé
     `confirmed` tại event `published`, trang vẽ QR cục bộ bằng `qr`.
   - Ticket API gửi `Cache-Control: no-store`. Trang giới hạn referrer, nhưng link
     vẫn cấp quyền xem vé cho bất kỳ ai sở hữu. Sau khi tải lại, trang hiện
     trạng thái mới nhất: `confirmed`, `checked_in` hoặc `cancelled`.

3. **Cấp lại vé (Re-issue) có phạm vi sự kiện:**
   - Nếu người dùng mất vé, lệnh cấp lại token mới bắt buộc lọc theo `event_id` VÀ `attendee_email` (hoặc `registration_id`):

     ```sql
     UPDATE registrations
     SET qr_token_hash = ?, updated_at = ?
     WHERE event_id = ? AND attendee_email = ? AND status = 'confirmed';
     ```

     _Tránh lỗi nghiêm trọng: 1 người đăng ký 2 sự kiện khác nhau bị cập nhật cùng 1 hash gây vỡ ràng buộc UNIQUE._

4. **Check-in và audit:** Tuân theo [transaction và phân loại lỗi](#46-endpoint-soát-vé-và-audit-nguyên-tử).
   Không tách UPDATE vé và success audit log thành hai lần commit độc lập.

5. **Giao thức gọi API Check-in của máy quét (Zero Staff Spoofing):**
   - Member 3 gọi `POST /api/check-in` với Payload chỉ gồm: `{ rawToken: string, eventId: string }`.
   - Client máy quét **tuyệt đối không gửi `staffId`**. Định danh nhân viên soát vé được bảo đảm 100% bằng Cookie phiên đăng nhập `better-auth.session_token` (được tự động đính kèm khi gọi API bằng `fetch` với `credentials: 'include'`) hoặc Header `Authorization: Bearer <session_token>`. Backend sẽ trích xuất `staffId` an toàn từ context phiên `c.get("user").id`.

---

### 5.2 Bàn giao cho Member 4 (Analytics Dashboard & Recharts)

Toàn bộ thao tác soát vé đều được ghi nhận vào `checkin_logs`. Member 4 có sẵn các câu query chuẩn hóa để vẽ biểu đồ bằng Recharts:

1. **Biểu đồ lưu lượng check-in theo khung giờ (Check-in Velocity Time-series):**
   Gom nhóm số lượt check-in thành công theo từng khoảng 15 phút ($15 \times 60 \times 1000 = 900,000$ ms):

   ```sql
   SELECT
     (scanned_at / 900000) * 900000 AS time_slot,
     COUNT(*) AS checkin_count
   FROM checkin_logs
   WHERE event_id = ? AND scan_result = 'success'
   GROUP BY time_slot
   ORDER BY time_slot ASC;
   ```

2. **Biểu đồ tròn kiểm soát an ninh (Security & Fraud Pie Chart):**
   Thống kê tỉ lệ các loại kết quả quét:

   ```sql
   SELECT scan_result, COUNT(*) AS count
   FROM checkin_logs
   WHERE event_id = ?
   GROUP BY scan_result;
   ```

   _Phân loại rõ: `success` (hợp lệ), `already_used` (gian lận/quét trùng), `invalid_token` (mã giả)._

3. **Chỉ số tổng quan (Overview Stats Cards):**
   - **Số người đã vào thực tế:** Lấy từ bảng `registrations` (`COUNT(*) WHERE status = 'checked_in'`).
   - **Tổng số lượt quét và lượt lỗi:** Lấy từ bảng `checkin_logs` (`COUNT(*) WHERE scan_result != 'success'`).
   - **Tỉ lệ lấp đầy:** `current_registrations / max_capacity * 100%`.
