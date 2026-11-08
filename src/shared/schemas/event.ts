import { z } from "zod";

export const imageUrlSchema = z
  .url()
  .max(2048)
  .refine((value) => {
    const url = URL.canParse(value) ? new URL(value) : null;
    return !!url && url.protocol === "https:" && !url.username && !url.password;
  }, "Ảnh bìa cần URL HTTPS, không chứa thông tin đăng nhập");
export const assignStaffSchema = z.object({
  staffId: z.string().min(1).max(200),
});

export const createEventSchema = z
  .object({
    title: z.string().trim().min(3, "Tiêu đề tối thiểu 3 ký tự").max(100),
    slug: z
      .string()
      .min(3)
      .regex(
        /^[a-z0-9-]+$/,
        "Slug chỉ được chứa chữ thường không dấu, số và dấu gạch ngang",
      )
      .optional(),
    description: z.string().optional(),
    imageUrl: imageUrlSchema.nullable().optional(),
    location: z.string().min(1, "Địa điểm không được để trống"),
    startTime: z.number().int().positive("Thời gian bắt đầu không hợp lệ"),
    endTime: z.number().int().positive("Thời gian kết thúc không hợp lệ"),
    maxCapacity: z.number().int().min(1, "Sức chứa tối thiểu là 1"),
    status: z.enum(["draft", "published"]).optional(),
  })
  .refine((data) => data.endTime > data.startTime, {
    message: "Thời gian kết thúc phải sau thời gian bắt đầu",
    path: ["endTime"],
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(3).max(100).optional(),
    slug: z
      .string()
      .min(3)
      .regex(/^[a-z0-9-]+$/)
      .optional(),
    description: z.string().optional(),
    imageUrl: imageUrlSchema.nullable().optional(),
    location: z.string().min(1).optional(),
    startTime: z.number().int().positive().optional(),
    endTime: z.number().int().positive().optional(),
    maxCapacity: z.number().int().min(1).optional(),
    status: z.enum(["draft", "published", "completed", "cancelled"]).optional(),
  })
  .refine(
    (data) => {
      if (data.startTime && data.endTime) {
        return data.endTime > data.startTime;
      }
      return true;
    },
    {
      message: "Thời gian kết thúc phải sau thời gian bắt đầu",
      path: ["endTime"],
    },
  );

export type UpdateEventInput = z.infer<typeof updateEventSchema>;
