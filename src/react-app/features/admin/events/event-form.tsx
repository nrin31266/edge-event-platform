import { Link } from "react-router";
import { NavigationPrompt } from "@/components/navigation-prompt";
import { useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { RiCheckLine, RiSaveLine } from "@remixicon/react";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldDescription,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { adminEventsApi, statusLabels, type AdminEvent } from "./api";
import {
  createEventSubmitter,
  toEventForm,
  type SaveResult,
  type EventFormValues,
} from "./form-model";
import { adminEventHref } from "./navigation";
import { AdminRequestError } from "../admin-ui";
import { AdminMutationAccess } from "../mutation-access";
import { EventCover } from "../../events/event-cover";
import { imageUrlSchema } from "../../../../shared/schemas/event";

type FormState = SaveResult | { status: "idle" | "submitting" };
const labels = {
  title: "Tên sự kiện",
  location: "Địa điểm",
  startTime: "Bắt đầu",
  endTime: "Kết thúc",
  maxCapacity: "Sức chứa",
} as const;

export function AdminEventForm({ event }: { event?: AdminEvent }) {
  const canMutate = useContext(AdminMutationAccess);
  const [initialValues] = useState(() => toEventForm(event));
  const [values, setValues] = useState(initialValues);
  const [confirmation, setConfirmation] = useState("");
  const [confirmationError, setConfirmationError] = useState(false);
  const [submit] = useState(() => createEventSubmitter(adminEventsApi, event));
  const [state, setState] = useState<FormState>({ status: "idle" });
  const form = useRef<HTMLFormElement>(null);
  const pending = state.status === "submitting";
  const disabled = pending || !canMutate();
  const mounted = useRef(true);
  const dirty =
    state.status !== "success" &&
    Object.entries(values).some(
      ([key, value]) => value !== initialValues[key as keyof EventFormValues],
    );
  const errors =
    state.status === "invalid" || state.status === "error" ? state.fields : {};
  const terminal =
    event?.status === "completed" || event?.status === "cancelled";
  const closing =
    !!event &&
    !terminal &&
    (values.status === "cancelled" || values.status === "completed");
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (state.status === "invalid" || state.status === "error")
      form.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')
        ?.focus();
  }, [state]);
  function set<K extends keyof EventFormValues>(
    key: K,
    value: EventFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || !canMutate()) return;
    if (closing && confirmation !== event?.title) {
      setConfirmationError(true);
      form.current
        ?.querySelector<HTMLInputElement>("#event-confirmation")
        ?.focus();
      return;
    }
    setState({ status: "submitting" });
    const result = await submit(values);
    if (mounted.current && result.status !== "ignored") setState(result);
  }
  function input(key: keyof typeof labels, type = "text") {
    return (
      <Field data-invalid={!!errors[key]} data-disabled={disabled} key={key}>
        <FieldLabel htmlFor={`event-${key}`}>
          {labels[key]} <span aria-hidden="true">*</span>
        </FieldLabel>
        <Input
          id={`event-${key}`}
          name={key}
          type={type}
          value={values[key]}
          required
          disabled={disabled}
          aria-invalid={!!errors[key]}
          aria-describedby={`event-${key}-help${errors[key] ? ` event-${key}-error` : ""}`}
          min={
            key === "maxCapacity"
              ? Math.max(1, event?.currentRegistrations ?? 0)
              : undefined
          }
          maxLength={key === "title" ? 100 : undefined}
          step={
            type === "datetime-local"
              ? "0.001"
              : key === "maxCapacity"
                ? "1"
                : undefined
          }
          onChange={(e) => set(key, e.target.value)}
        />
        <FieldDescription id={`event-${key}-help`}>
          {key === "startTime" || key === "endTime"
            ? "Giờ Việt Nam (UTC+7), kể cả khi máy đang ở múi giờ khác."
            : key === "maxCapacity"
              ? `Số nguyên từ ${Math.max(1, event?.currentRegistrations ?? 0)} trở lên.`
              : key === "title"
                ? "Từ 3 đến 100 ký tự."
                : "Địa điểm diễn ra sự kiện."}
        </FieldDescription>
        {errors[key] ? (
          <FieldError id={`event-${key}-error`}>{errors[key]}</FieldError>
        ) : null}
      </Field>
    );
  }
  if (state.status === "success")
    return (
      <div role="status" className="flex flex-col items-start gap-5">
        <Alert>
          <RiCheckLine aria-hidden="true" />
          <AlertTitle>
            {event ? "Đã lưu thay đổi" : "Đã tạo bản nháp"}
          </AlertTitle>
          <AlertDescription>
            {state.event.title}
            {event
              ? " đã được cập nhật."
              : ". Sự kiện chưa xuất hiện công khai; bạn có thể công bố trong phần chỉnh sửa."}
          </AlertDescription>
        </Alert>
        <div className="flex flex-wrap gap-3">
          <Button
            nativeButton={false}
            render={<Link to={adminEventHref(state.event.id)} />}
          >
            Xem sự kiện
          </Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link to="/admin/events" />}
          >
            Về danh sách
          </Button>
        </div>
      </div>
    );
  if (
    state.status === "error" &&
    (state.error.status === 401 || state.error.status === 403)
  )
    return <AdminRequestError error={state.error} />;
  return (
    <form
      ref={form}
      noValidate
      onSubmit={save}
      aria-busy={pending}
      className="flex flex-col gap-6"
    >
      <NavigationPrompt when={dirty} />
      {state.status === "error" ? (
        <Alert variant="destructive" tabIndex={-1}>
          <AlertTitle>Chưa thể lưu sự kiện</AlertTitle>
          <AlertDescription>
            {state.error.message}
            {state.error.status === 409
              ? " Kiểm tra sức chứa và trạng thái mới nhất. Dữ liệu bạn vừa nhập vẫn được giữ lại."
              : ""}
          </AlertDescription>
        </Alert>
      ) : null}
      {state.status === "invalid" ? (
        <p role="alert" tabIndex={-1} className="text-sm text-destructive">
          Vui lòng kiểm tra các trường được đánh dấu.
        </p>
      ) : null}
      {state.status === "unchanged" ? (
        <p role="status" className="text-sm text-muted-foreground">
          Chưa có thay đổi để lưu.
        </p>
      ) : null}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Thông tin sự kiện</CardTitle>
            <CardDescription>Các trường có dấu * là bắt buộc.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              {input("title")}
              <Field data-invalid={!!errors.imageUrl}>
                <FieldLabel htmlFor="event-imageUrl">
                  Ảnh bìa · URL HTTPS (tùy chọn)
                </FieldLabel>
                <Input
                  id="event-imageUrl"
                  name="imageUrl"
                  type="url"
                  maxLength={2048}
                  placeholder="https://…/anh-su-kien.jpg"
                  value={values.imageUrl ?? ""}
                  onChange={(e) => set("imageUrl", e.target.value)}
                  disabled={disabled}
                  aria-invalid={!!errors.imageUrl}
                />
                <FieldDescription>Để trống nếu chưa có ảnh.</FieldDescription>
                {errors.imageUrl ? (
                  <FieldError>{errors.imageUrl}</FieldError>
                ) : null}
                <EventCover
                  imageUrl={
                    imageUrlSchema.safeParse(values.imageUrl).success
                      ? values.imageUrl
                      : null
                  }
                  title={values.title || "Sự kiện mới"}
                  startTime={event?.startTime ?? Date.now()}
                  className="rounded-xl max-h-48"
                />
              </Field>
              {input("location")}
              <Field>
                <FieldLabel htmlFor="event-description">Mô tả</FieldLabel>
                <Textarea
                  id="event-description"
                  name="description"
                  rows={6}
                  value={values.description}
                  disabled={disabled}
                  onChange={(e) => set("description", e.target.value)}
                  aria-invalid={!!errors.description}
                  aria-describedby={
                    errors.description ? "event-description-error" : undefined
                  }
                />
                {errors.description ? (
                  <FieldError id="event-description-error">
                    {errors.description}
                  </FieldError>
                ) : null}
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Lịch và sức chứa</CardTitle>
            <CardDescription>
              Thời gian kết thúc phải sau thời gian bắt đầu.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup>
              <FieldGroup className="grid gap-6 md:grid-cols-2">
                {input("startTime", "datetime-local")}
                {input("endTime", "datetime-local")}
              </FieldGroup>
              {input("maxCapacity", "number")}
              {event ? (
                <Field
                  data-invalid={!!errors.status}
                  data-disabled={disabled || terminal}
                >
                  <FieldLabel htmlFor="event-status">Trạng thái</FieldLabel>
                  <NativeSelect
                    id="event-status"
                    name="status"
                    value={values.status}
                    disabled={disabled || terminal}
                    aria-invalid={!!errors.status}
                    aria-describedby="event-status-help"
                    onChange={(e) => set("status", e.target.value)}
                  >
                    {Object.entries(statusLabels).map(([value, label]) => (
                      <NativeSelectOption key={value} value={value}>
                        {label}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <FieldDescription id="event-status-help">
                    {terminal
                      ? "Trạng thái này đã đóng và không thể mở lại. Bạn vẫn có thể cập nhật thông tin sự kiện."
                      : "Công bố để mở đăng ký. Hoàn tất hoặc hủy sẽ đóng đăng ký và không thể mở lại."}
                  </FieldDescription>
                  {errors.status ? (
                    <FieldError>{errors.status}</FieldError>
                  ) : null}
                </Field>
              ) : null}
              {closing ? (
                <>
                  <Alert variant="destructive">
                    <AlertTitle>
                      Thay đổi trạng thái không thể đảo ngược
                    </AlertTitle>
                    <AlertDescription>
                      Sự kiện sẽ ngừng nhận đăng ký và không thể chuyển về bản
                      nháp hoặc công bố lại.
                    </AlertDescription>
                  </Alert>
                  <Field data-invalid={confirmationError}>
                    <FieldLabel htmlFor="event-confirmation">
                      Nhập tên sự kiện để xác nhận
                    </FieldLabel>
                    <FieldDescription id="event-confirmation-help">
                      Nhập chính xác: <strong>{event?.title}</strong>
                    </FieldDescription>
                    <Input
                      id="event-confirmation"
                      value={confirmation}
                      autoComplete="off"
                      disabled={disabled}
                      aria-invalid={confirmationError}
                      aria-describedby="event-confirmation-help"
                      onChange={(e) => {
                        setConfirmation(e.target.value);
                        setConfirmationError(false);
                      }}
                    />
                    {confirmationError ? (
                      <FieldError>
                        Tên xác nhận chưa khớp với sự kiện.
                      </FieldError>
                    ) : null}
                  </Field>
                </>
              ) : null}
            </FieldGroup>
          </CardContent>
        </Card>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={disabled}>
          {pending ? (
            <Spinner aria-hidden="true" data-icon="inline-start" />
          ) : (
            <RiSaveLine aria-hidden="true" data-icon="inline-start" />
          )}
          {pending ? "Đang lưu…" : event ? "Lưu thay đổi" : "Tạo bản nháp"}
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={
            <Link to={event ? adminEventHref(event.id) : "/admin/events"} />
          }
        >
          Quay lại{event ? " sự kiện" : " danh sách"}
        </Button>
        <span role="status" className="text-sm text-muted-foreground">
          {pending ? "Đang xử lý yêu cầu. Vui lòng đợi." : ""}
        </span>
      </div>
    </form>
  );
}
