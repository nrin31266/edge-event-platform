import { Link, useNavigate } from "react-router";
import { NavigationPrompt } from "@/components/navigation-prompt";
import { useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { RiSaveLine, RiEyeLine } from "@remixicon/react";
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
  prepareEventSave,
  toEventForm,
  type SaveResult,
  type EventFormValues,
} from "./form-model";
import { adminEventHref } from "./navigation";
import { AdminRequestError } from "../admin-ui";
import { AdminMutationAccess } from "../mutation-access";
import { EventPreview } from "./event-preview";

type FormState = SaveResult | { status: "idle" | "submitting" };
const labels = {
  title: "Tên sự kiện",
  location: "Địa điểm",
  startTime: "Bắt đầu",
  endTime: "Kết thúc",
  maxCapacity: "Sức chứa",
} as const;

export function AdminEventForm({
  event,
  onSaved,
}: {
  event?: AdminEvent;
  onSaved?: (event: AdminEvent) => void;
}) {
  const navigate = useNavigate();
  const canMutate = useContext(AdminMutationAccess);
  const [initialValues] = useState(() => toEventForm(event));
  const [values, setValues] = useState(initialValues);
  const [confirmation, setConfirmation] = useState("");
  const [confirmationError, setConfirmationError] = useState(false);
  const [submit] = useState(() => createEventSubmitter(adminEventsApi, event));
  const [state, setState] = useState<FormState>({ status: "idle" });
  const [preview, setPreview] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const pending = state.status === "submitting";
  const disabled = pending;
  const canSave = !pending && canMutate();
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
  useEffect(() => {
    if (state.status === "success") {
      onSaved?.(state.event);
      void navigate(adminEventHref(state.event.id), { replace: true });
    }
  }, [state, navigate, onSaved]);
  function set<K extends keyof EventFormValues>(
    key: K,
    value: EventFormValues[K],
  ) {
    setValues((previous) => ({ ...previous, [key]: value }));
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || !canMutate()) return;
    if (!event) {
      const prepared = prepareEventSave(values);
      if (prepared.status !== "ready") {
        setState(prepared);
        return;
      }
      setState({ status: "idle" });
      setPreview(true);
      return;
    }
    if (closing && confirmation !== event?.title) {
      setConfirmationError(true);
      form.current
        ?.querySelector<HTMLInputElement>("#event-confirmation")
        ?.focus();
      return;
    }
    await confirmSave();
  }
  async function confirmSave() {
    if (pending || !canMutate()) return;
    setPreview(false);
    setState({ status: "submitting" });
    const result = await submit(values);
    if (mounted.current && result.status !== "ignored") setState(result);
  }
  function input(key: keyof typeof labels, type = "text") {
    const help = key === "title" || key === "maxCapacity";
    return (
      <Field
        className="gap-2"
        data-invalid={!!errors[key]}
        data-disabled={disabled}
        key={key}
      >
        <FieldLabel htmlFor={`event-${key}`}>
          {labels[key]} <span aria-hidden="true">*</span>
        </FieldLabel>
        <Input
          id={`event-${key}`}
          name={key}
          type={type}
          value={
            type === "datetime-local" ? values[key].slice(0, 16) : values[key]
          }
          required
          disabled={disabled}
          aria-invalid={!!errors[key]}
          aria-describedby={
            [
              help ? `event-${key}-help` : "",
              errors[key] ? `event-${key}-error` : "",
            ]
              .filter(Boolean)
              .join(" ") || undefined
          }
          min={
            key === "maxCapacity"
              ? Math.max(1, event?.currentRegistrations ?? 0)
              : undefined
          }
          maxLength={key === "title" ? 100 : undefined}
          step={
            type === "datetime-local"
              ? "60"
              : key === "maxCapacity"
                ? "1"
                : undefined
          }
          onChange={(e) => set(key, e.target.value)}
        />
        {help ? (
          <FieldDescription id={`event-${key}-help`}>
            {key === "maxCapacity"
              ? `Số nguyên từ ${Math.max(1, event?.currentRegistrations ?? 0)} trở lên.`
              : key === "title"
                ? "Từ 3 đến 100 ký tự."
                : "Địa điểm diễn ra sự kiện."}
          </FieldDescription>
        ) : null}
        {errors[key] ? (
          <FieldError id={`event-${key}-error`}>{errors[key]}</FieldError>
        ) : null}
      </Field>
    );
  }
  if (state.status === "success")
    return <div role="status">Đang mở sự kiện…</div>;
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
      className="flex w-full max-w-5xl flex-col gap-5"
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
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Thông tin sự kiện</CardTitle>
            <CardDescription>Các trường có dấu * là bắt buộc.</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="gap-4">
              {input("title")}
              <Field>
                <FieldLabel htmlFor="event-description">Mô tả</FieldLabel>
                <Textarea
                  id="event-description"
                  name="description"
                  rows={5}
                  className="h-24 min-h-24 field-sizing-fixed"
                  placeholder="Giới thiệu nội dung, hoạt động và những điều người tham dự cần biết."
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
                  aria-describedby="event-imageUrl-help"
                />
                <FieldDescription id="event-imageUrl-help">
                  Để trống để dùng ảnh bìa theo ngày sự kiện.
                </FieldDescription>
                {errors.imageUrl ? (
                  <FieldError>{errors.imageUrl}</FieldError>
                ) : null}
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Thời gian và địa điểm</CardTitle>
            <CardDescription>
              Giờ Việt Nam (UTC+7). Kết thúc sau bắt đầu.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="gap-4">
              <FieldGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {input("startTime", "datetime-local")}
                {input("endTime", "datetime-local")}
              </FieldGroup>
              {input("location")}
              <FieldGroup className="grid gap-4 sm:grid-cols-2">
                {input("maxCapacity", "number")}
                <Field
                  data-invalid={!!errors.status}
                  data-disabled={disabled || terminal}
                >
                  <FieldLabel htmlFor="event-status">
                    {event ? "Trạng thái" : "Khi tạo sự kiện"}
                  </FieldLabel>
                  <NativeSelect
                    id="event-status"
                    name="status"
                    value={values.status}
                    disabled={disabled || terminal}
                    aria-invalid={!!errors.status}
                    aria-describedby="event-status-help"
                    className="w-full"
                    onChange={(e) => set("status", e.target.value)}
                  >
                    {Object.entries(
                      event
                        ? statusLabels
                        : { draft: "Lưu bản nháp", published: "Công bố ngay" },
                    ).map(([value, label]) => (
                      <NativeSelectOption key={value} value={value}>
                        {label}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <FieldDescription id="event-status-help">
                    {!event
                      ? values.status === "published"
                        ? "Xuất hiện công khai và mở đăng ký ngay sau khi xác nhận."
                        : "Lưu để hoàn thiện; chưa xuất hiện công khai."
                      : terminal
                        ? "Trạng thái này đã đóng và không thể mở lại. Bạn vẫn có thể cập nhật thông tin sự kiện."
                        : "Công bố để mở đăng ký. Hoàn tất hoặc hủy sẽ đóng đăng ký và không thể mở lại."}
                  </FieldDescription>
                  {errors.status ? (
                    <FieldError>{errors.status}</FieldError>
                  ) : null}
                </Field>
              </FieldGroup>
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
        <Button type="submit" size="lg" disabled={!canSave}>
          {pending ? (
            <Spinner aria-hidden="true" data-icon="inline-start" />
          ) : event ? (
            <RiSaveLine aria-hidden="true" data-icon="inline-start" />
          ) : (
            <RiEyeLine aria-hidden="true" data-icon="inline-start" />
          )}
          {pending ? "Đang lưu…" : event ? "Lưu thay đổi" : "Xem trước sự kiện"}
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
      {!event && preview ? (
        <EventPreview
          values={values}
          open={preview}
          onOpenChange={setPreview}
          onConfirm={() => void confirmSave()}
          canConfirm={canSave}
        />
      ) : null}
    </form>
  );
}
