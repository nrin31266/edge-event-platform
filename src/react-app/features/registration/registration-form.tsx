import { Link } from "react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  RiErrorWarningLine,
  RiTicketLine,
  RiUserLine,
  RiMailLine,
  RiPhoneLine,
} from "@remixicon/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupInput,
  InputGroupAddon,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import type { PublicEvent } from "@/features/events/api";
import {
  createRegistrationSubmitter,
  type RegistrationValues,
  type SubmissionResult,
} from "./submit-registration";
import type { RegistrationReceipt } from "./api";

const fields = [
  {
    name: "attendeeName",
    icon: RiUserLine,
    label: "Họ tên",
    type: "text",
    autoComplete: "name",
    required: true,
    help: "Từ 2 đến 50 ký tự, theo tên người tham dự.",
  },
  {
    name: "attendeeEmail",
    icon: RiMailLine,
    label: "Email",
    type: "email",
    autoComplete: "email",
    required: true,
    help: "Mỗi email chỉ giữ một vé hợp lệ cho sự kiện.",
  },
  {
    name: "attendeePhone",
    icon: RiPhoneLine,
    label: "Số điện thoại",
    type: "tel",
    autoComplete: "tel",
    required: false,
    help: "Không bắt buộc. Nếu nhập, dùng 8–15 ký tự gồm chữ số, dấu + hoặc khoảng trắng.",
  },
] as const;
type FormState =
  | { status: "idle" | "submitting" }
  | Exclude<SubmissionResult, { status: "ignored" }>;

export function RegistrationForm({
  event,
  backUrl,
  onSuccess,
}: {
  event: PublicEvent;
  backUrl: string;
  onSuccess: (receipt: RegistrationReceipt) => void;
}) {
  const [values, setValues] = useState<RegistrationValues>({
    attendeeName: "",
    attendeeEmail: "",
    attendeePhone: "",
  });
  const [state, setState] = useState<FormState>({ status: "idle" });
  const [submit] = useState(createRegistrationSubmitter);
  const formRef = useRef<HTMLFormElement>(null);
  const pending = state.status === "submitting";
  const blocked =
    event.isFull || (state.status === "error" && state.error.blocked);
  const errors =
    state.status === "invalid"
      ? state.fields
      : state.status === "error"
        ? state.error.fields
        : {};

  // Wait until inputs have been re-enabled after the pending render.
  useEffect(() => {
    if (state.status !== "invalid" && state.status !== "error") return;
    const fieldErrors =
      state.status === "invalid" ? state.fields : state.error.fields;
    const first = fields.find((field) => fieldErrors[field.name]);
    const target =
      first && !blocked
        ? formRef.current?.querySelector<HTMLInputElement>(
            `[name="${first.name}"]`,
          )
        : formRef.current?.querySelector<HTMLElement>('[role="alert"]');
    target?.focus();
  }, [state, blocked]);

  async function handleSubmit(eventToSubmit: FormEvent<HTMLFormElement>) {
    eventToSubmit.preventDefault();
    if (pending || blocked || state.status === "success") return;
    setState({ status: "submitting" });
    const result = await submit(event.id, values);
    if (result.status === "ignored") return;
    setState(result);
    if (result.status === "success") {
      onSuccess(result.receipt);
      return;
    }
  }

  if (state.status === "success") return null;
  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2">
          <RiUserLine
            aria-hidden="true"
            className="size-5 text-muted-foreground"
          />
          <h2 id="registration-form-heading" className="font-bold">
            Thông tin người tham dự
          </h2>
        </CardTitle>
        <CardDescription>
          Các trường họ tên và email là bắt buộc. Bạn không cần đăng nhập để
          đăng ký.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          ref={formRef}
          id="attendee-registration"
          noValidate
          aria-labelledby="registration-form-heading"
          aria-busy={pending}
          onSubmit={handleSubmit}
          className="flex flex-col gap-6"
        >
          {state.status === "error" ? (
            <Alert variant="destructive" tabIndex={-1}>
              <RiErrorWarningLine aria-hidden="true" />
              <AlertTitle>
                {state.error.blocked
                  ? "Không thể đăng ký sự kiện"
                  : "Chưa thể hoàn tất đăng ký"}
              </AlertTitle>
              <AlertDescription>{state.error.message}</AlertDescription>
            </Alert>
          ) : null}
          {state.status === "invalid" ? (
            <p role="alert" tabIndex={-1} className="text-sm text-destructive">
              Vui lòng sửa các trường được đánh dấu bên dưới.
            </p>
          ) : null}
          <FieldSet disabled={pending || blocked}>
            <FieldGroup>
              {fields.map((field) => (
                <Field
                  key={field.name}
                  data-invalid={!!errors[field.name]}
                  data-disabled={pending || blocked}
                >
                  <FieldLabel htmlFor={`registration-${field.name}`}>
                    {field.label}
                    {field.required ? " *" : " (không bắt buộc)"}
                  </FieldLabel>
                  <InputGroup>
                    <InputGroupAddon>
                      <field.icon aria-hidden="true" />
                    </InputGroupAddon>
                    <InputGroupInput
                      id={`registration-${field.name}`}
                      name={field.name}
                      type={field.type}
                      autoComplete={field.autoComplete}
                      spellCheck={field.name === "attendeeName"}
                      autoCapitalize={
                        field.type === "email" ? "none" : undefined
                      }
                      required={field.required}
                      value={values[field.name]}
                      aria-invalid={!!errors[field.name]}
                      aria-describedby={`registration-${field.name}-help${errors[field.name] ? ` registration-${field.name}-error` : ""}`}
                      onChange={(change) =>
                        setValues((previous) => ({
                          ...previous,
                          [field.name]: change.target.value,
                        }))
                      }
                    />
                  </InputGroup>
                  <FieldDescription id={`registration-${field.name}-help`}>
                    {field.help}
                  </FieldDescription>
                  {errors[field.name] ? (
                    <FieldError id={`registration-${field.name}-error`}>
                      {errors[field.name]}
                    </FieldError>
                  ) : null}
                </Field>
              ))}
            </FieldGroup>
          </FieldSet>
          <p role="status" className="text-sm text-muted-foreground">
            {pending
              ? "Đang xác nhận đăng ký. Vui lòng giữ trang này mở và không gửi lại yêu cầu."
              : "Sau khi đăng ký thành công, bạn cần lưu link vé bí mật hiển thị trên trang xác nhận."}
          </p>
        </form>
      </CardContent>
      <CardFooter className="flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <Button
          type="submit"
          form="attendee-registration"
          size="lg"
          disabled={pending || blocked}
        >
          {pending ? (
            <Spinner
              aria-label="Đang đăng ký"
              data-icon="inline-start"
              className="motion-reduce:animate-none"
            />
          ) : (
            <RiTicketLine aria-hidden="true" data-icon="inline-start" />
          )}
          {pending
            ? "Đang đăng ký…"
            : blocked
              ? "Đăng ký không khả dụng"
              : "Xác nhận đăng ký"}
        </Button>
        <Button
          variant="ghost"
          nativeButton={false}
          render={<Link to={backUrl} />}
        >
          Quay lại sự kiện
        </Button>
      </CardFooter>
    </Card>
  );
}
