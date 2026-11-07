import { z } from "zod";
import { createAdminRequest, AdminApiError } from "../api";
import { createStaffSchema } from "../../../../shared/schemas/auth";

const staffSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  email: z.string().email(),
  role: z.literal("staff"),
  createdAt: z.iso.datetime({ offset: true }),
});
export type StaffAccount = z.infer<typeof staffSchema>;
export type StaffValues = { name: string; email: string; password: string };
export const staffFieldMessages: Record<keyof StaffValues, string> = {
  name: "Họ tên cần từ 2 đến 50 ký tự.",
  email: "Vui lòng nhập email đúng định dạng.",
  password: "Mật khẩu ban đầu cần ít nhất 8 ký tự.",
};
export function validateStaff(values: StaffValues) {
  return createStaffSchema.safeParse(values, {
    error: (issue) =>
      staffFieldMessages[issue.path?.[0] as keyof StaffValues] ??
      "Dữ liệu chưa hợp lệ.",
  });
}

export function createAdminStaffApi(
  transport: typeof fetch = (...args) => globalThis.fetch(...args),
) {
  const request = createAdminRequest(transport);
  // Account APIs can contain sensitive error text. Never pass server-provided
  // messages/details to the UI or retain an echoed password in an error object.
  async function safe<T>(load: () => Promise<T>): Promise<T> {
    try {
      return await load();
    } catch (cause) {
      if (!(cause instanceof AdminApiError)) throw cause;
      const details =
        cause.code === "VALIDATION_ERROR"
          ? cause.details.flatMap(({ path }) =>
              path === "name" || path === "email" || path === "password"
                ? [
                    {
                      path,
                      message: staffFieldMessages[path as keyof StaffValues],
                    },
                  ]
                : [],
            )
          : [];
      throw new AdminApiError(
        cause.status,
        cause.code,
        cause.status === 409 && cause.code === "CONFLICT"
          ? "Email này đã được sử dụng. Hãy chọn email khác."
          : cause.status === 0
            ? "Không thể kết nối. Kiểm tra mạng rồi thử lại."
            : "Chưa thể hoàn tất yêu cầu. Vui lòng thử lại.",
        details,
      );
    }
  }
  return {
    list: (signal?: AbortSignal) =>
      safe(() => request("/api/admin/staff", z.array(staffSchema), { signal })),
    create: (values: StaffValues) =>
      safe(() => {
        const { name, email, password } = createStaffSchema.parse(values);
        return request("/api/admin/staff", staffSchema, {
          method: "POST",
          body: JSON.stringify({ name, email, password }),
        });
      }),
  };
}
export const adminStaffApi = createAdminStaffApi();
