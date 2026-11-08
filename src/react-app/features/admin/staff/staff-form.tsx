import { useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { RiUserAddLine } from "@remixicon/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { AdminApiError } from "../api";
import { AdminMutationAccess } from "../mutation-access";
import {
  adminStaffApi,
  validateStaff,
  type StaffAccount,
  type StaffValues,
} from "./api";

const blank: StaffValues = { name: "", email: "", password: "" };
type Fields = Partial<Record<keyof StaffValues, string>>;
type State =
  | { status: "idle" | "submitting" }
  | { status: "invalid"; fields: Fields }
  | { status: "error"; error: AdminApiError; fields: Fields }
  | { status: "success"; staff: StaffAccount };

export function StaffForm({
  enabled,
  onCreated,
  onDenied,
}: {
  enabled: boolean;
  onCreated: () => void;
  onDenied: (error: AdminApiError) => void;
}) {
  const canMutate = useContext(AdminMutationAccess);
  const [values, setValues] = useState(blank);
  const [state, setState] = useState<State>({ status: "idle" });
  const locked = useRef(false);
  const mounted = useRef(true);
  const formRef = useRef<HTMLFormElement>(null);
  const pending = state.status === "submitting";
  const disabled = !enabled || pending || !canMutate();
  const errors =
    state.status === "invalid" || state.status === "error" ? state.fields : {};
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (state.status === "invalid" || state.status === "error")
      (
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
        formRef.current?.querySelector<HTMLElement>('[role="alert"]')
      )?.focus();
  }, [state]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enabled || locked.current || !canMutate()) return;
    const parsed = validateStaff(values);
    if (!parsed.success) {
      const fields: Fields = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "name" || key === "email" || key === "password")
          fields[key] ??= issue.message;
      }
      setState({ status: "invalid", fields });
      return;
    }
    locked.current = true;
    setState({ status: "submitting" });
    try {
      const staff = await adminStaffApi.create(parsed.data);
      if (!mounted.current) return;
      setValues(blank);
      setState({ status: "success", staff });
      onCreated();
    } catch (cause) {
      if (!mounted.current) return;
      const error =
        cause instanceof AdminApiError ? cause : new AdminApiError(0);
      if (error.status === 401 || error.status === 403) {
        setValues(blank);
        onDenied(error);
        return;
      }
      const fields: Fields = {};
      if (error.status === 409 && error.code === "CONFLICT")
        fields.email = error.message;
      for (const { path, message } of error.details)
        if (path === "name" || path === "email" || path === "password")
          fields[path] ??= message;
      setState({ status: "error", error, fields });
    } finally {
      locked.current = false;
    }
  }
  return (
    <Card className="min-w-0 self-start">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RiUserAddLine
            aria-hidden="true"
            className="size-5 text-muted-foreground"
          />
          <h2 id="staff-create-title">Tạo tài khoản Staff</h2>
        </CardTitle>
        <CardDescription>
          Cấp tài khoản cho nhân viên soát vé tại cổng.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          ref={formRef}
          aria-labelledby="staff-create-title"
          aria-busy={pending}
          noValidate
          onSubmit={save}
          className="flex flex-col gap-5"
        >
          {state.status === "success" ? (
            <Alert role="status">
              <AlertTitle>Đã tạo tài khoản Staff</AlertTitle>
              <AlertDescription className="break-words">
                {state.staff.name} ({state.staff.email}) có thể đăng nhập tại
                trang soát vé. Hãy bàn giao mật khẩu ban đầu qua kênh riêng an
                toàn.
              </AlertDescription>
            </Alert>
          ) : state.status === "error" ? (
            <Alert variant="destructive" tabIndex={-1}>
              <AlertTitle>Chưa thể tạo tài khoản</AlertTitle>
              <AlertDescription>
                {state.error.message} Nếu kết nối bị gián đoạn sau khi gửi, hãy
                làm mới danh sách để kiểm tra trước khi thử lại.
              </AlertDescription>
            </Alert>
          ) : state.status === "invalid" ? (
            <p role="alert" className="text-sm text-destructive">
              Vui lòng kiểm tra các trường được đánh dấu.
            </p>
          ) : null}
          <FieldGroup>
            {(
              [
                ["name", "Họ tên", "text"],
                ["email", "Email", "email"],
                ["password", "Mật khẩu ban đầu", "password"],
              ] as const
            ).map(([key, label, type]) => (
              <Field
                key={key}
                data-invalid={!!errors[key]}
                data-disabled={disabled}
              >
                <FieldLabel htmlFor={`new-staff-${key}`}>{label}</FieldLabel>
                <Input
                  id={`new-staff-${key}`}
                  name={key}
                  type={type}
                  value={values[key]}
                  required
                  disabled={disabled}
                  autoComplete={key === "password" ? "new-password" : "off"}
                  autoCapitalize={key === "email" ? "none" : undefined}
                  spellCheck={key === "name"}
                  aria-invalid={!!errors[key]}
                  aria-describedby={
                    `${key === "password" ? "staff-password-help " : ""}${errors[key] ? `new-staff-${key}-error` : ""}`.trim() ||
                    undefined
                  }
                  onChange={(event) => {
                    setValues((previous) => ({
                      ...previous,
                      [key]: event.target.value,
                    }));
                    if (state.status === "success")
                      setState({ status: "idle" });
                  }}
                />
                {key === "password" ? (
                  <FieldDescription id="staff-password-help">
                    Ít nhất 8 ký tự. Mật khẩu sẽ được xóa khỏi form sau khi tạo
                    thành công.
                  </FieldDescription>
                ) : null}
                {errors[key] ? (
                  <FieldError id={`new-staff-${key}-error`}>
                    {errors[key]}
                  </FieldError>
                ) : null}
              </Field>
            ))}
          </FieldGroup>
          <Button
            type="submit"
            size="lg"
            disabled={disabled}
            className="w-full"
          >
            {pending ? (
              <Spinner aria-hidden="true" data-icon="inline-start" />
            ) : (
              <RiUserAddLine aria-hidden="true" data-icon="inline-start" />
            )}
            {pending ? "Đang tạo…" : "Tạo tài khoản Staff"}
          </Button>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Tài khoản mới có vai trò Staff. Phân công họ trong mục Nhân sự của
            từng sự kiện để cấp quyền soát vé.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
