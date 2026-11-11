import type { ApiErrorCode } from "../shared/types/api";
import { ref, schemas } from "./openapi-schemas";

const statusDescriptions: Record<string, string> = {
  400: "Yêu cầu không hợp lệ",
  401: "Cần đăng nhập",
  403: "Không đủ quyền",
  404: "Không tìm thấy dữ liệu",
  409: "Xung đột dữ liệu hoặc trạng thái",
  429: "Quá nhiều yêu cầu",
  500: "Lỗi hệ thống",
};

const errorMessages: Record<ApiErrorCode, string> = {
  INVALID_JSON: "Nội dung JSON không hợp lệ",
  VALIDATION_ERROR: "Dữ liệu không hợp lệ; details chỉ ra trường lỗi khi có",
  BAD_REQUEST:
    "Yêu cầu không thể thực hiện với dữ liệu hoặc trạng thái hiện tại",
  UNAUTHENTICATED: "Phiên đăng nhập thiếu, không hợp lệ hoặc đã hết hạn",
  FORBIDDEN: "Không đủ quyền hoặc bootstrap token không hợp lệ",
  NOT_FOUND: "Không tìm thấy tài nguyên",
  CONFLICT:
    "Dữ liệu trùng, trạng thái đã đổi hoặc không cho phép thay đổi hiện tại",
  INTERNAL_ERROR: "Không thể hoàn tất yêu cầu lúc này",
  EVENT_FULL: "Sự kiện đã hết chỗ đăng ký",
  REGISTRATION_EXISTS: "Email đã có vé còn hiệu lực trong sự kiện",
  TICKET_INVALID: "Không tìm thấy vé hoặc token không hợp lệ",
  TICKET_ALREADY_USED: "Vé đã được check-in trước đó",
  TICKET_EVENT_MISMATCH: "Vé thuộc sự kiện khác",
  TICKET_CANCELLED: "Vé đã bị hủy",
  EVENT_NOT_OPEN: "Sự kiện không mở cho thao tác này hoặc đã hết giờ đăng ký",
};

function errors(cases: Record<number, ApiErrorCode[]>) {
  return Object.fromEntries(
    Object.entries({ ...cases, 500: ["INTERNAL_ERROR"] as ApiErrorCode[] }).map(
      ([status, codes]) => [
        status,
        {
          description: statusDescriptions[status],
          content: {
            "application/json": {
              schema: ref("ApiErrorResponse"),
              examples: Object.fromEntries(
                codes.map((code) => [
                  code,
                  {
                    summary: code,
                    value: { error: { code, message: errorMessages[code] } },
                  },
                ]),
              ),
            },
          },
        },
      ],
    ),
  );
}
const nativeAuthErrors = (...statuses: number[]) =>
  Object.fromEntries(
    statuses.map((status) => [
      String(status),
      {
        description:
          status === 401
            ? "Email hoặc mật khẩu không đúng"
            : statusDescriptions[status],
        content: {
          "application/json": {
            schema: ref("AuthError"),
            ...(status === 401
              ? {
                  example: {
                    code: "INVALID_EMAIL_OR_PASSWORD",
                    message: "Invalid email or password",
                  },
                }
              : {}),
          },
        },
      },
    ]),
  );
const response = (name: keyof typeof schemas, description: string) => ({
  description,
  content: { "application/json": { schema: ref(name) } },
});
const request = (
  name: keyof typeof schemas,
  example: Record<string, unknown>,
  required = true,
) => ({
  required,
  content: { "application/json": { schema: ref(name), example } },
});
const sessionSecurity = [{ bearerAuth: [] }, { sessionCookie: [] }];
const protectedOperation = (
  tag: string,
  summary: string,
  description: string,
) => ({ tags: [tag], summary, description, security: sessionSecurity });
const eventIdParameter = {
  name: "id",
  in: "path",
  required: true,
  description: "ID sự kiện, ví dụ evt_cloud_2026.",
  schema: { type: "string" },
  example: "evt_cloud_2026",
} as const;
const searchParameter = {
  name: "q",
  in: "query",
  description:
    "Tìm literal theo tên/địa điểm (người đăng ký: tên/email/mã vé), tối đa 100 ký tự.",
  schema: { type: "string", maxLength: 100 },
};
const paginationParameters = (defaultLimit: number, maxLimit: number) => [
  {
    name: "page",
    in: "query",
    description: "Trang nguyên dương, bắt đầu từ 1.",
    schema: { type: "integer", minimum: 1, default: 1 },
  },
  {
    name: "limit",
    in: "query",
    description: `Số phần tử mỗi trang; server cap ở ${maxLimit}. Giá trị không phải số nguyên dương trả 400.`,
    schema: {
      type: "integer",
      minimum: 1,
      maximum: maxLimit,
      default: defaultLimit,
    },
  },
];

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Edge Event Platform API",
    version: "1.0.0",
    description:
      "Đăng nhập tại **Auth**, rồi nhập `token` vào **Authorize → bearerAuth** (không thêm tiền tố Bearer).\n\nAPI nghiệp vụ trả dữ liệu trực tiếp; lỗi có `error.code`, `error.message` và `details` khi cần. Xem **Schema** và **Responses** trong từng API.",
  },
  tags: [
    { name: "Health", description: "Worker và D1; không cần đăng nhập" },
    {
      name: "Auth",
      description: "Đăng nhập, kiểm tra phiên, đăng xuất — Better Auth native",
    },
    {
      name: "Events",
      description: "Danh sách/chi tiết public của event published",
    },
    {
      name: "Registrations",
      description: "Đăng ký/hủy vé public; không cần tài khoản",
    },
    {
      name: "Tickets",
      description: "Claim vé bằng mã vé + opaque token bí mật",
    },
    { name: "Check-in", description: "Staff hoặc admin soát vé và ghi audit" },
    {
      name: "Admin Events",
      description: "Chỉ admin: event, registrations và analytics",
    },
    {
      name: "Admin Staff",
      description: "Chỉ admin: cấp và liệt kê tài khoản staff",
    },
    {
      name: "Bootstrap",
      description: "Khởi tạo admin đầu tiên bằng X-Bootstrap-Token",
    },
  ],
  paths: {
    "/api/admin/dashboard": {
      get: {
        ...protectedOperation(
          "Admin Events",
          "Dashboard overview",
          "Admin. Counts toàn bộ dữ liệu; active registration gồm confirmed và checked_in. dailyActivity gồm đúng 14 ngày lịch Việt Nam đến hôm nay: registrations tính mọi lượt tạo kể cả vé đã hủy, checkins theo checked_in_at; ngày trống trả 0, không tính timestamp tương lai. Danh sách next/draft tối đa 5 mỗi loại.",
        ),
        responses: {
          "200": response("Dashboard", "Tổng quan và thời điểm tải"),
          ...errors({ 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"] }),
        },
      },
    },
    "/api/admin/events/{id}/staff": {
      get: {
        ...protectedOperation(
          "Admin Staff",
          "List event assignments",
          "Admin. Một sự kiện có nhiều Staff; không trả thông tin credential.",
        ),
        parameters: [eventIdParameter],
        responses: {
          "200": response("AssignedStaffList", "Staff đã được giao"),
          ...errors({
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
            404: ["NOT_FOUND"],
          }),
        },
      },
      post: {
        ...protectedOperation(
          "Admin Staff",
          "Assign a Staff member",
          "Admin. Thêm một cặp phân công; không thay thế các Staff khác. Tạo tài khoản không tự cấp quyền mọi event.",
        ),
        parameters: [eventIdParameter],
        requestBody: request("AssignStaffInput", { staffId: "staff-id" }),
        responses: {
          "201": response("AssignmentResult", "Phân công mới"),
          "200": response("AssignmentResult", "Đã được phân công, idempotent"),
          ...errors({
            400: ["INVALID_JSON", "VALIDATION_ERROR"],
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
            404: ["NOT_FOUND"],
          }),
        },
      },
    },
    "/api/admin/events/{id}/staff/{staffId}": {
      delete: {
        ...protectedOperation(
          "Admin Staff",
          "Remove one assignment",
          "Admin. Gỡ một cặp; không xóa Staff, các phân công khác hoặc audit. Cặp đã vắng vẫn trả 204 nếu sự kiện còn hoạt động. Sự kiện đã xoá trả 409, kể cả khi xoá đồng thời với thao tác gỡ.",
        ),
        parameters: [
          eventIdParameter,
          {
            name: "staffId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "204": { description: "Phân công đã vắng" },
          ...errors({
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
            404: ["NOT_FOUND"],
            409: ["CONFLICT"],
          }),
        },
      },
    },
    "/api/staff/events": {
      get: {
        ...protectedOperation(
          "Check-in",
          "List assigned events",
          "Staff: chỉ published event được giao. Admin: mọi published event. Không trả PII người tham dự.",
        ),
        parameters: [searchParameter, ...paginationParameters(10, 50)],
        responses: {
          "200": response("StaffEventList", "Danh sách có phân trang"),
          ...errors({
            400: ["VALIDATION_ERROR"],
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
          }),
        },
      },
    },
    "/api/staff/events/{id}": {
      get: {
        ...protectedOperation(
          "Check-in",
          "Get assigned event",
          "Kiểm tra quyền hiện tại. Phân công bị gỡ trả 403; event không published trả 404.",
        ),
        parameters: [eventIdParameter],
        responses: {
          "200": response("StaffEvent", "Ngữ cảnh scanner và counts nhỏ"),
          ...errors({
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
            404: ["NOT_FOUND"],
          }),
        },
      },
    },
    "/api/": {
      get: {
        tags: ["Health"],
        summary: "Worker health",
        security: [],
        responses: {
          "200": response(
            "WorkerHealth",
            "Worker đang phản hồi; không kiểm tra D1",
          ),
        },
      },
    },
    "/api/health/db": {
      get: {
        tags: ["Health"],
        summary: "D1 health",
        security: [],
        responses: {
          "200": response("DatabaseHealth", "D1 truy vấn SELECT 1 thành công"),
          ...errors({}),
        },
      },
    },
    "/api/events": {
      get: {
        tags: ["Events"],
        summary: "List published events",
        security: [],
        description: "Danh sách sự kiện đã công bố, có phân trang.",
        parameters: [
          searchParameter,
          {
            name: "time",
            in: "query",
            schema: {
              type: "string",
              enum: ["all", "upcoming", "ongoing", "past"],
              default: "all",
            },
          },
          ...paginationParameters(10, 50),
        ],
        responses: {
          "200": response("EventList", "Danh sách public, có thể rỗng"),
          ...errors({ 400: ["VALIDATION_ERROR"] }),
        },
      },
    },
    "/api/events/{slug}": {
      get: {
        tags: ["Events"],
        summary: "Get published event",
        security: [],
        parameters: [
          {
            name: "slug",
            in: "path",
            required: true,
            description: "Slug công khai của sự kiện.",
            schema: { type: "string" },
            example: "cloud-summit-2026",
          },
        ],
        responses: {
          "200": response("PublicEvent", "Event published và số chỗ còn lại"),
          ...errors({ 404: ["NOT_FOUND"] }),
        },
      },
    },
    "/api/events/{id}/register": {
      post: {
        tags: ["Registrations"],
        summary: "Register attendee",
        security: [],
        description:
          "Đăng ký vé cho sự kiện còn chỗ. Giữ rawToken từ response để tra cứu và check-in.",
        parameters: [eventIdParameter],
        requestBody: request("RegisterInput", {
          attendeeName: "Nguyen Van A",
          attendeeEmail: "attendee@example.test",
          attendeePhone: "+84901234567",
        }),
        responses: {
          "201": response("RegistrationData", "Vé mới; rawToken là bí mật"),
          ...errors({
            400: ["INVALID_JSON", "VALIDATION_ERROR", "EVENT_NOT_OPEN"],
            404: ["NOT_FOUND"],
            409: ["EVENT_FULL", "REGISTRATION_EXISTS"],
          }),
        },
      },
    },
    "/api/events/{id}/cancel-registration": {
      post: {
        tags: ["Registrations"],
        summary: "Cancel registration",
        security: [],
        description:
          "Hủy vé chưa check-in bằng email và mã vé. Thành công trả 204, không có body.",
        parameters: [eventIdParameter],
        requestBody: request("CancelRegistrationInput", {
          attendeeEmail: "attendee@example.test",
          ticketCode: "EVT-ABC123",
        }),
        responses: {
          "204": { description: "Đã hủy và trả chỗ; không có response body" },
          ...errors({
            400: ["INVALID_JSON", "VALIDATION_ERROR", "BAD_REQUEST"],
          }),
        },
      },
    },
    "/api/tickets/{ticketCode}": {
      get: {
        tags: ["Tickets"],
        summary: "Claim ticket with opaque token",
        security: [],
        description: "Tra cứu vé bằng ticketCode và token nhận khi đăng ký.",
        parameters: [
          {
            name: "ticketCode",
            in: "path",
            required: true,
            description: "ticketCode trả từ đăng ký.",
            schema: { type: "string" },
            example: "EVT-ABC123",
          },
          {
            name: "token",
            in: "query",
            required: true,
            description: "Token bí mật nhận từ response đăng ký.",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": response("TicketClaimData", "Thông tin vé; QR dùng qrToken"),
          ...errors({ 400: ["VALIDATION_ERROR"], 404: ["TICKET_INVALID"] }),
        },
      },
    },
    "/api/check-in": {
      post: {
        ...protectedOperation(
          "Check-in",
          "Check in a ticket",
          "Staff cần phân công hiện tại cho event; Admin được bypass. Quyền được kiểm tra trước tra vé và trong atomic UPDATE. Vé đúng sự kiện published và chỉ check-in một lần.",
        ),
        requestBody: request("CheckinInput", {
          eventId: "evt_cloud_2026",
          rawToken: "tkn_4b68e91f-0e12-4f38-8926-2580df3f9bca",
        }),
        responses: {
          "200": response("CheckinResult", "Check-in và audit thành công"),
          ...errors({
            400: [
              "INVALID_JSON",
              "VALIDATION_ERROR",
              "TICKET_EVENT_MISMATCH",
              "TICKET_CANCELLED",
              "EVENT_NOT_OPEN",
            ],
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
            404: ["TICKET_INVALID", "NOT_FOUND"],
            409: ["TICKET_ALREADY_USED"],
          }),
        },
      },
    },
    "/api/admin/events": {
      get: {
        ...protectedOperation(
          "Admin Events",
          "List all events",
          "Admin. Mặc định bỏ qua sự kiện đã xoá; dùng status=deleted để xem lịch sử.",
        ),
        parameters: [
          searchParameter,
          {
            name: "status",
            in: "query",
            description: "Lọc trạng thái; bỏ qua tương đương all.",
            schema: {
              type: "string",
              default: "all",
              enum: [
                "all",
                "draft",
                "published",
                "completed",
                "cancelled",
                "deleted",
              ],
            },
          },
          ...paginationParameters(10, 50),
        ],
        responses: {
          "200": response(
            "AdminEventList",
            "Danh sách quản trị { events, pagination }",
          ),
          ...errors({
            400: ["VALIDATION_ERROR"],
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
          }),
        },
      },
      post: {
        ...protectedOperation(
          "Admin Events",
          "Create event",
          "Admin. Tạo draft mặc định hoặc gửi status=published để công bố ngay. Không nhận trạng thái kết thúc khi tạo. Backend tự sinh slug khi bỏ trống; đổi title giữ nguyên slug. Có thể gửi slug explicit để tương thích client cũ.",
        ),
        requestBody: request("CreateEventInput", {
          title: "New local event",
          location: "Hall A",
          startTime: 1800000000000,
          endTime: 1800007200000,
          maxCapacity: 100,
        }),
        responses: {
          "201": response("AdminEvent", "Sự kiện vừa tạo."),
          ...errors({
            400: ["INVALID_JSON", "VALIDATION_ERROR"],
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
            409: ["CONFLICT"],
          }),
        },
      },
    },
    "/api/admin/events/{id}": {
      delete: {
        ...protectedOperation(
          "Admin Events",
          "Delete event",
          "Admin. Xoá mềm, ngừng đăng ký/check-in và giữ lịch sử. Gọi lại không đổi thời điểm xoá.",
        ),
        parameters: [eventIdParameter],
        responses: {
          "200": response("AdminEvent", "Sự kiện đã xoá, có deletedAt."),
          ...errors({
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
            404: ["NOT_FOUND"],
          }),
        },
      },
      get: {
        ...protectedOperation(
          "Admin Events",
          "Get event",
          "Admin. Chi tiết sự kiện ở mọi trạng thái.",
        ),
        parameters: [eventIdParameter],
        responses: {
          "200": response("AdminEventDetail", "Event và remainingSpots/isFull"),
          ...errors({
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
            404: ["NOT_FOUND"],
          }),
        },
      },
      patch: {
        ...protectedOperation(
          "Admin Events",
          "Update event",
          "Admin. Gửi các trường cần đổi. Sự kiện đã hủy hoặc hoàn tất không thể mở lại.",
        ),
        parameters: [eventIdParameter],
        requestBody: request("UpdateEventInput", { status: "published" }),
        responses: {
          "200": response("AdminEvent", "Event sau cập nhật"),
          ...errors({
            400: ["INVALID_JSON", "VALIDATION_ERROR"],
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
            404: ["NOT_FOUND"],
            409: ["CONFLICT"],
          }),
        },
      },
    },
    "/api/admin/events/{id}/registrations": {
      get: {
        ...protectedOperation(
          "Admin Events",
          "List registrations",
          "Admin. Danh sách vé có phân trang.",
        ),
        parameters: [
          eventIdParameter,
          searchParameter,
          {
            name: "status",
            in: "query",
            schema: {
              type: "string",
              enum: ["all", "confirmed", "checked_in", "cancelled"],
              default: "all",
            },
          },
          ...paginationParameters(20, 100),
        ],
        responses: {
          "200": response(
            "RegistrationList",
            "Danh sách vé, gồm cả cancelled/checked_in",
          ),
          ...errors({
            400: ["VALIDATION_ERROR"],
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
          }),
        },
      },
    },
    "/api/admin/events/{id}/analytics": {
      get: {
        ...protectedOperation(
          "Admin Events",
          "Get attendance analytics",
          "Admin. Thống kê đăng ký, check-in và kết quả quét vé.",
        ),
        parameters: [eventIdParameter],
        responses: {
          "200": response(
            "Analytics",
            "Analytics trực tiếp; timeSeries/scanResults có thể rỗng",
          ),
          ...errors({
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
            404: ["NOT_FOUND"],
          }),
        },
      },
    },
    "/api/admin/staff": {
      get: {
        ...protectedOperation(
          "Admin Staff",
          "List staff",
          "Admin. Danh sách nhân viên.",
        ),
        responses: {
          "200": response("StaffList", "Danh sách staff"),
          ...errors({ 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"] }),
        },
      },
      post: {
        ...protectedOperation(
          "Admin Staff",
          "Create staff",
          "Admin. Tạo tài khoản có quyền staff.",
        ),
        requestBody: request("CreateStaffInput", {
          name: "New Staff",
          email: "new-staff@example.test",
          password: "LocalStaff!2026",
        }),
        responses: {
          "201": response("Staff", "Staff mới, không bao gồm password"),
          ...errors({
            400: ["INVALID_JSON", "VALIDATION_ERROR"],
            401: ["UNAUTHENTICATED"],
            403: ["FORBIDDEN"],
            409: ["CONFLICT"],
          }),
        },
      },
    },
    "/api/auth/sign-in/email": {
      post: {
        tags: ["Auth"],
        summary: "Better Auth email sign-in",
        security: [],
        description:
          "Đăng nhập, rồi dùng token trả về để Authorize bearerAuth.",
        requestBody: request("SignInInput", {
          email: "admin@example.com",
          password: "LocalDemo!2026",
        }),
        responses: {
          "200": {
            ...response(
              "SignInResult",
              "Đăng nhập thành công; token ở top-level",
            ),
            headers: {
              "set-auth-token": {
                description: "Session token có thể dùng cho bearerAuth.",
                schema: { type: "string" },
              },
              "Set-Cookie": {
                description: "Cookie HttpOnly do trình duyệt quản lý.",
                schema: { type: "string" },
              },
            },
          },
          ...nativeAuthErrors(400, 401, 403, 429, 500),
        },
      },
    },
    "/api/auth/sign-out": {
      post: {
        tags: ["Auth"],
        summary: "Sign out",
        security: [{}, ...sessionSecurity],
        description:
          "Đăng xuất phiên hiện tại. Xóa token cũ trong Authorize trước khi đổi tài khoản.",
        requestBody: request("SignOutInput", {}, false),
        responses: {
          "200": response("SignOutResult", "Đã đăng xuất."),
          ...nativeAuthErrors(400, 403, 429, 500),
        },
      },
    },
    "/api/auth/get-session": {
      get: {
        tags: ["Auth"],
        summary: "Get session",
        security: [{}, ...sessionSecurity],
        description: "Trả về phiên đăng nhập, hoặc null nếu chưa đăng nhập.",
        responses: {
          "200": response(
            "SessionResult",
            "Phiên native Better Auth hoặc null",
          ),
          ...nativeAuthErrors(400, 403, 429, 500),
        },
      },
    },
    "/api/internal/bootstrap-admin": {
      post: {
        tags: ["Bootstrap"],
        summary: "Create first production admin",
        description:
          "Khởi tạo admin đầu tiên bằng X-Bootstrap-Token. Trả 409 nếu đã có admin.",
        security: [{ bootstrapToken: [] }],
        requestBody: request("BootstrapInput", {
          name: "Initial Admin",
          email: "admin@example.test",
          password: "StrongPassword!123",
        }),
        responses: {
          "201": response("BootstrapResult", "Admin đầu tiên đã tạo"),
          ...errors({
            400: ["INVALID_JSON", "VALIDATION_ERROR"],
            403: ["FORBIDDEN"],
            409: ["CONFLICT"],
          }),
        },
      },
    },
  },
  components: {
    schemas,
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "Better Auth session token",
        description:
          "Nhập token từ response đăng nhập, không thêm tiền tố Bearer.",
      },
      sessionCookie: {
        type: "apiKey",
        in: "cookie",
        name: "better-auth.session_token",
        description:
          "Cookie do trình duyệt quản lý. Để thử API trên Swagger, hãy dùng bearerAuth.",
      },
      bootstrapToken: {
        type: "apiKey",
        in: "header",
        name: "X-Bootstrap-Token",
        description: "Token riêng để khởi tạo admin đầu tiên.",
      },
    },
  },
} as const;
