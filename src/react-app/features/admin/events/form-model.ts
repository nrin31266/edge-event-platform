import {
  createEventSchema,
  updateEventSchema,
  type CreateEventInput,
  type UpdateEventInput,
} from "../../../../shared/schemas/event";
import {
  AdminEventApiError,
  type AdminEvent,
  type AdminEventsApi,
} from "./api";

export type EventFormValues = {
  title: string;
  slug: string;
  imageUrl?: string;
  description: string;
  location: string;
  startTime: string;
  endTime: string;
  maxCapacity: string;
  status: string;
};
export type FormErrors = Partial<Record<keyof EventFormValues, string>>;
export function toVietnamInput(time: number) {
  return new Date(time + 7 * 60 * 60 * 1000).toISOString().slice(0, 23);
}
export function parseVietnamInput(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(value))
    return Number.NaN;
  const time = Date.parse(`${value}+07:00`);
  return Number.isFinite(time) &&
    toVietnamInput(time).slice(0, value.length) === value
    ? time
    : Number.NaN;
}
export function toEventForm(event?: AdminEvent): EventFormValues {
  return {
    title: event?.title ?? "",
    slug: event?.slug ?? "",
    imageUrl: event?.imageUrl ?? "",
    description: event?.description ?? "",
    location: event?.location ?? "",
    startTime: event ? toVietnamInput(event.startTime) : "",
    endTime: event ? toVietnamInput(event.endTime) : "",
    maxCapacity: event ? String(event.maxCapacity) : "30",
    status: event?.status ?? "draft",
  };
}
function fieldErrors(issues: { path: string; message: string }[]): FormErrors {
  const fields: FormErrors = {};
  for (const issue of issues) {
    const key = issue.path;
    if (
      key === "title" ||
      key === "slug" ||
      key === "imageUrl" ||
      key === "description" ||
      key === "location" ||
      key === "startTime" ||
      key === "endTime" ||
      key === "maxCapacity" ||
      key === "status"
    )
      fields[key] ??= issue.message;
  }
  return fields;
}
export type SaveResult =
  | { status: "invalid"; fields: FormErrors }
  | { status: "error"; error: AdminEventApiError; fields: FormErrors }
  | { status: "success"; event: AdminEvent }
  | { status: "ignored" | "unchanged" };

type PreparedSave =
  | { status: "ready"; input: CreateEventInput; changes: UpdateEventInput }
  | { status: "invalid"; fields: FormErrors }
  | { status: "unchanged" };

// Preview and save share validation; preview never dispatches a request.
export function prepareEventSave(
  values: EventFormValues,
  existing?: AdminEvent,
): PreparedSave {
  const input = {
    title: values.title.trim(),
    ...(values.slug.trim() ? { slug: values.slug.trim() } : {}),
    ...(values.imageUrl?.trim()
      ? { imageUrl: values.imageUrl.trim() }
      : existing?.imageUrl
        ? { imageUrl: null }
        : {}),
    description: values.description,
    location: values.location.trim(),
    startTime: parseVietnamInput(values.startTime),
    endTime: parseVietnamInput(values.endTime),
    maxCapacity: values.maxCapacity.trim()
      ? Number(values.maxCapacity)
      : Number.NaN,
    status: values.status,
  };
  const validationMessages: Record<keyof EventFormValues, string> = {
    title: "Tên sự kiện cần từ 3 đến 100 ký tự.",
    slug: "Slug cần ít nhất 3 ký tự, chỉ gồm chữ thường không dấu, số và dấu gạch ngang.",
    imageUrl: "Dùng URL ảnh HTTPS, không chứa tài khoản hoặc mật khẩu.",
    description: "Mô tả chưa hợp lệ.",
    location: "Vui lòng nhập địa điểm.",
    startTime: "Thời gian bắt đầu chưa hợp lệ.",
    endTime: "Thời gian kết thúc chưa hợp lệ.",
    maxCapacity: "Sức chứa phải là số nguyên từ 1 trở lên.",
    status: "Vui lòng chọn trạng thái hợp lệ.",
  };
  const parsed = (existing ? updateEventSchema : createEventSchema).safeParse(
    input,
    {
      error: (issue) => {
        const key = issue.path?.[0];
        return typeof key === "string" && key in validationMessages
          ? validationMessages[key as keyof EventFormValues]
          : "Dữ liệu chưa hợp lệ.";
      },
    },
  );
  if (!parsed.success) {
    const fields = fieldErrors(
      parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    );
    if (!Number.isFinite(input.startTime))
      fields.startTime = "Nhập thời gian bắt đầu hợp lệ theo giờ Việt Nam.";
    if (!Number.isFinite(input.endTime))
      fields.endTime = "Nhập thời gian kết thúc hợp lệ theo giờ Việt Nam.";
    if (!Number.isInteger(input.maxCapacity) || input.maxCapacity < 1)
      fields.maxCapacity = "Sức chứa phải là số nguyên từ 1 trở lên.";
    return { status: "invalid", fields };
  }
  if (existing && input.maxCapacity < existing.currentRegistrations)
    return {
      status: "invalid",
      fields: {
        maxCapacity: `Sức chứa tối thiểu là ${existing.currentRegistrations}, bằng số đăng ký hiện tại.`,
      },
    };
  if (
    existing &&
    (existing.status === "completed" || existing.status === "cancelled") &&
    values.status !== existing.status
  )
    return {
      status: "invalid",
      fields: { status: "Sự kiện đã hoàn tất hoặc đã hủy không thể mở lại." },
    };
  const changes: UpdateEventInput = {};
  if (existing) {
    const previous = { ...existing, description: existing.description ?? "" };
    // Parse the changed fields again: no identifiers, counters or timestamps
    // owned by the server can enter a PATCH payload.
    const entries = Object.entries(parsed.data).filter(
      ([key, value]) => previous[key as keyof typeof previous] !== value,
    );
    Object.assign(
      changes,
      updateEventSchema.parse(Object.fromEntries(entries)),
    );
    if (!entries.length) return { status: "unchanged" };
  }
  return {
    status: "ready",
    input: createEventSchema.parse(
      existing ? { ...input, status: undefined } : input,
    ),
    changes,
  };
}

export function createEventSubmitter(
  api: AdminEventsApi,
  existing?: AdminEvent,
) {
  let locked = false;
  return async (values: EventFormValues): Promise<SaveResult> => {
    if (locked) return { status: "ignored" };
    const prepared = prepareEventSave(values, existing);
    if (prepared.status !== "ready") return prepared;
    locked = true;
    let succeeded = false;
    try {
      const event = existing
        ? await api.update(existing.id, prepared.changes)
        : await api.create(prepared.input);
      succeeded = true;
      return { status: "success", event };
    } catch (cause) {
      const error =
        cause instanceof AdminEventApiError ? cause : new AdminEventApiError(0);
      return { status: "error", error, fields: fieldErrors(error.details) };
    } finally {
      locked = succeeded;
    }
  };
}
