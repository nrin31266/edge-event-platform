import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email không đúng định dạng"),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự"),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const createStaffSchema = z.object({
  name: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự").max(50),
  email: z.string().trim().toLowerCase().email("Email không đúng định dạng"),
  password: z.string().min(8, "Mật khẩu ban đầu tối thiểu 8 ký tự"),
  role: z.literal("staff").default("staff"),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;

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
