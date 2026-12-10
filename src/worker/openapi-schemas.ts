import { z, type ZodType } from "zod";
import { API_ERROR_CODES } from "../shared/types/api";
import { createStaffSchema } from "../shared/schemas/auth";
import {
  createEventSchema,
  updateEventSchema,
  assignStaffSchema,
} from "../shared/schemas/event";
import {
  registerEventSchema,
  cancelRegistrationSchema,
} from "../shared/schemas/registration";
import { checkinSchema } from "../shared/schemas/checkin";

export const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const object = (
  properties: Record<string, object>,
  required = Object.keys(properties),
) => ({ type: "object", required, properties });
const array = (items: object) => ({ type: "array", items });
const text = { type: "string" };
const integer = { type: "integer" };
const timestamp = {
  type: "integer",
  format: "int64",
  description: "Unix timestamp tính bằng milliseconds (UTC).",
};
const date = {
  type: "string",
  format: "date-time",
  description: "Thời gian ISO 8601 do Better Auth trả về.",
};
const email = { type: "string", format: "email" };
const eventStatus = {
  type: "string",
  enum: ["draft", "published", "completed", "cancelled"],
};
const registrationStatus = {
  type: "string",
  enum: ["confirmed", "checked_in", "cancelled"],
};

const fieldDescriptions: Record<string, string> = {
  title: "Tiêu đề sự kiện.",
  slug: "Đường dẫn public duy nhất của sự kiện.",
  imageUrl:
    "URL ảnh HTTPS tùy chọn, tối đa 2048 ký tự, không có credential; null để xóa.",
  staffId: "ID tài khoản Staff cần phân công, không phải Admin.",
  description: "Mô tả sự kiện.",
  location: "Địa điểm tổ chức.",
  startTime: "Thời gian bắt đầu, Unix milliseconds UTC.",
  endTime: "Thời gian kết thúc, Unix milliseconds UTC; phải sau startTime.",
  maxCapacity: "Sức chứa; không được thấp hơn số vé còn hiệu lực.",
  status: "Trạng thái sự kiện; cancelled/completed không thể mở lại.",
  name: "Họ tên tài khoản.",
  email: "Email tài khoản.",
  password: "Mật khẩu tài khoản, giữ nguyên khoảng trắng.",
  role: "Quyền cố định staff.",
  attendeeName: "Tên người tham dự.",
  attendeeEmail:
    "Email người tham dự; mỗi sự kiện chỉ có một vé còn hiệu lực cho mỗi email.",
  attendeePhone: "8–15 ký tự, gồm số, dấu + hoặc khoảng trắng.",
  ticketCode: "Mã vé nhận từ response đăng ký.",
  eventId: "ID sự kiện, không phải slug.",
  rawToken: "rawToken từ đăng ký hoặc qrToken từ API vé.",
  rememberMe: "Giữ phiên đăng nhập; mặc định true.",
  callbackURL: "URL chuyển hướng sau đăng nhập/đăng xuất (tùy chọn).",
  disableRedirect: "Tắt chuyển hướng khi đăng xuất (tùy chọn).",
  state: "State chuyển hướng (tùy chọn).",
};

function input(schema: ZodType, description: string) {
  const generated = z.toJSONSchema(schema, {
    target: "openapi-3.0",
    io: "input",
  });
  return {
    ...generated,
    description,
    properties: Object.fromEntries(
      Object.entries(generated.properties ?? {}).map(([name, property]) => [
        name,
        {
          ...(typeof property === "object" && property !== null
            ? property
            : {}),
          description: fieldDescriptions[name],
        },
      ]),
    ),
  };
}

const eventFields = {
  id: text,
  title: text,
  slug: text,
  description: { ...text, nullable: true },
  imageUrl: { ...text, nullable: true, format: "uri" },
  location: text,
  startTime: timestamp,
  endTime: timestamp,
  maxCapacity: integer,
  currentRegistrations: integer,
  createdAt: timestamp,
};
const derivedCapacity = {
  remainingSpots: integer,
  isFull: { type: "boolean" },
};
const adminEventFields = {
  deletedAt: { ...timestamp, nullable: true },
  ...eventFields,
  status: eventStatus,
  createdBy: { ...text, nullable: true },
  updatedAt: timestamp,
};
const pagination = object({
  page: { ...integer, minimum: 1 },
  limit: { ...integer, minimum: 1 },
  total: { ...integer, minimum: 0 },
  totalPages: { ...integer, minimum: 1 },
});
const staffFields = {
  id: text,
  name: text,
  email,
  role: { type: "string", enum: ["staff"] },
  createdAt: date,
};
const authUser = object(
  {
    id: text,
    name: text,
    email,
    emailVerified: { type: "boolean" },
    role: { type: "string", enum: ["admin", "staff"] },
    image: { ...text, nullable: true },
    createdAt: date,
    updatedAt: date,
    banned: { type: "boolean", nullable: true },
    banReason: { ...text, nullable: true },
    banExpires: { ...date, nullable: true },
  },
  ["id", "name", "email", "emailVerified", "role", "createdAt", "updatedAt"],
);

export const schemas = {
  AssignStaffInput: input(
    assignStaffSchema,
    "Thêm riêng một Staff vào sự kiện. Không thay thế phân công khác.",
  ),
  AssignmentResult: object({ eventId: text, staffId: text }),
  AssignedStaffList: array(
    object({ id: text, name: text, email, assignedAt: timestamp }),
  ),
  StaffEvent: object({
    id: text,
    title: text,
    slug: text,
    imageUrl: eventFields.imageUrl,
    location: text,
    startTime: timestamp,
    endTime: timestamp,
    status: eventStatus,
    maxCapacity: integer,
    currentRegistrations: integer,
    checkedIn: integer,
  }),
  StaffEventList: object({ events: array(ref("StaffEvent")), pagination }),
  Dashboard: object({
    summary: object({
      totalEvents: integer,
      totalRegistrations: integer,
      totalCheckedIn: integer,
      totalStaff: integer,
    }),
    statusCounts: object({
      draft: integer,
      published: integer,
      completed: integer,
      cancelled: integer,
    }),
    dailyActivity: {
      type: "array",
      minItems: 14,
      maxItems: 14,
      items: object({
        day: timestamp,
        registrations: integer,
        checkins: integer,
      }),
    },
    upcoming: array(ref("DashboardEvent")),
    drafts: array(ref("DashboardEvent")),
    generatedAt: timestamp,
  }),
  DashboardEvent: object({
    id: text,
    title: text,
    slug: text,
    status: eventStatus,
    location: text,
    startTime: timestamp,
    endTime: timestamp,
    maxCapacity: integer,
    currentRegistrations: integer,
  }),
  CreateEventInput: input(
    createEventSchema,
    "Sự kiện mới ở trạng thái draft. endTime phải sau startTime.",
  ),
  UpdateEventInput: input(
    updateEventSchema,
    "Chỉ gửi trường cần đổi; endTime phải sau startTime.",
  ),
  CreateStaffInput: input(createStaffSchema, "Admin tạo tài khoản staff."),
  BootstrapInput: input(
    createStaffSchema.omit({ role: true }),
    "Cần X-Bootstrap-Token và hệ thống chưa có admin.",
  ),
  RegisterInput: input(
    registerEventSchema,
    "Không cần đăng nhập. Sự kiện phải published và còn chỗ.",
  ),
  CancelRegistrationInput: input(
    cancelRegistrationSchema,
    "Hủy vé chưa check-in bằng email và mã vé. Thành công trả 204, không có body.",
  ),
  CheckinInput: input(checkinSchema, "Staff/admin soát vé cho đúng sự kiện."),
  SignInInput: input(
    z.object({
      email: z.string().email(),
      password: z.string(),
      rememberMe: z.boolean().default(true).optional(),
      callbackURL: z.string().optional(),
    }),
    "Đăng nhập tài khoản, lấy token để thử API cần xác thực.",
  ),
  SignOutInput: input(
    z.object({
      callbackURL: z.string().optional(),
      disableRedirect: z.boolean().optional(),
      state: z.string().optional(),
    }),
    "Có thể bỏ body hoặc gửi {}.",
  ),
  WorkerHealth: object({ name: { type: "string", enum: ["Cloudflare"] } }),
  DatabaseHealth: object({
    status: { type: "string", enum: ["healthy"] },
    d1: object({ is_alive: { type: "integer", enum: [1] } }),
  }),
  PublicEvent: object({ ...eventFields, ...derivedCapacity }),
  AdminEvent: object(adminEventFields),
  AdminEventDetail: object({ ...adminEventFields, ...derivedCapacity }),
  EventList: object({ events: array(ref("PublicEvent")), pagination }),
  AdminEventList: object({
    events: array(ref("AdminEventDetail")),
    pagination,
  }),
  RegistrationData: object({
    registrationId: text,
    ticketCode: text,
    rawToken: {
      ...text,
      description: "Token bí mật để tra cứu và check-in.",
    },
    claimUrl: {
      type: "string",
      format: "uri",
      description: "Link bí mật để mở trang vé và hiển thị QR.",
    },
    attendeeName: text,
    attendeeEmail: email,
    eventTitle: text,
    startTime: timestamp,
  }),
  TicketClaimData: object({
    id: text,
    ticketCode: text,
    attendeeName: text,
    attendeeEmail: email,
    status: registrationStatus,
    checkedInAt: { ...timestamp, nullable: true },
    createdAt: timestamp,
    event: object({
      id: text,
      title: text,
      slug: text,
      location: text,
      startTime: timestamp,
      endTime: timestamp,
      status: eventStatus,
      deletedAt: { ...timestamp, nullable: true },
    }),
    qrToken: {
      ...text,
      description: "Token dùng để vẽ QR.",
    },
  }),
  RegistrationList: object({
    registrations: array(
      object({
        id: text,
        attendeeName: text,
        attendeeEmail: email,
        attendeePhone: { ...text, nullable: true },
        ticketCode: text,
        status: registrationStatus,
        checkedInAt: { ...timestamp, nullable: true },
        createdAt: timestamp,
      }),
    ),
    pagination,
  }),
  CheckinResult: object({
    ticketCode: text,
    attendeeName: text,
    checkedInAt: timestamp,
  }),
  Staff: object(staffFields),
  StaffList: array(ref("Staff")),
  BootstrapResult: object({
    id: text,
    role: { type: "string", enum: ["admin"] },
  }),
  Analytics: object({
    event: object({ id: text, title: text, slug: text, status: eventStatus }),
    summary: object({
      totalCapacity: integer,
      totalRegistrations: integer,
      totalCheckedIn: integer,
      totalFailedScans: integer,
      attendanceRate: {
        type: "number",
        description: "Tỷ lệ check-in (%).",
      },
      occupancyRate: {
        type: "number",
        description: "Tỷ lệ lấp đầy (%).",
      },
    }),
    timeSeries: array(
      object({
        timeSlot: timestamp,
        formattedTime: {
          type: "string",
          description: "HH:mm theo Asia/Ho_Chi_Minh; bucket 15 phút.",
        },
        count: integer,
      }),
    ),
    scanResults: array(
      object({
        result: {
          type: "string",
          enum: ["success", "already_used", "invalid_token", "event_mismatch"],
        },
        count: integer,
      }),
    ),
  }),
  AuthUser: authUser,
  SignInResult: object(
    {
      redirect: { type: "boolean" },
      token: {
        ...text,
        description: "Token dùng cho Authorize → bearerAuth.",
      },
      user: ref("AuthUser"),
      url: text,
    },
    ["redirect", "token", "user"],
  ),
  SessionResult: {
    ...object({
      user: ref("AuthUser"),
      session: object(
        {
          id: text,
          userId: text,
          token: text,
          expiresAt: date,
          createdAt: date,
          updatedAt: date,
          ipAddress: { ...text, nullable: true },
          userAgent: { ...text, nullable: true },
        },
        ["id", "userId", "expiresAt", "createdAt", "updatedAt"],
      ),
    }),
    nullable: true,
    description: "Trả null nếu chưa đăng nhập.",
  },
  SignOutResult: object(
    {
      success: { type: "boolean", enum: [true] },
      url: text,
      redirect: { type: "boolean" },
    },
    ["success"],
  ),
  ApiErrorResponse: object({
    error: object(
      {
        code: { type: "string", enum: API_ERROR_CODES },
        message: {
          ...text,
          description: "Thông báo lỗi.",
        },
        details: array(
          object({
            path: {
              ...text,
              description: "Đường dẫn trường JSON hoặc query parameter bị lỗi.",
            },
            message: text,
          }),
        ),
      },
      ["code", "message"],
    ),
  }),
  AuthError: object(
    {
      code: {
        ...text,
        description: "Mã lỗi xác thực.",
      },
      message: text,
    },
    ["message"],
  ),
};
