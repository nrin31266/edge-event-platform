import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  RiCalendarEventLine,
  RiEyeLine,
  RiEyeOffLine,
  RiLoginBoxLine,
  RiMailLine,
  RiLockLine,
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
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { createLoginSubmitter, type LoginResult } from "./auth-actions";

type FormState = { status: "idle" | "submitting" } | LoginResult;

export function LoginPage({ onSuccess }: { onSuccess: () => void }) {
  const [values, setValues] = useState({ email: "", password: "" });
  const [visible, setVisible] = useState(false);
  const [state, setState] = useState<FormState>({ status: "idle" });
  const [submit] = useState(createLoginSubmitter);
  const formRef = useRef<HTMLFormElement>(null);
  const pending = state.status === "submitting" || state.status === "success";
  const errors = state.status === "invalid" ? state.fields : {};

  useEffect(() => {
    if (state.status === "invalid") {
      formRef.current
        ?.querySelector<HTMLInputElement>('[aria-invalid="true"]')
        ?.focus();
    } else if (state.status === "error") {
      formRef.current?.querySelector<HTMLElement>('[role="alert"]')?.focus();
    }
  }, [state]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setState({ status: "submitting" });
    const result = await submit(values);
    if (result.status === "ignored") return;
    setState(result);
    if (result.status === "success") {
      setValues((previous) => ({ ...previous, password: "" }));
      onSuccess();
    }
  }

  return (
    <main
      id="main-content"
      className="mx-auto grid min-h-svh w-full max-w-6xl items-center gap-6 p-5 sm:p-10 md:grid-cols-2 md:gap-12"
    >
      <div className="relative hidden min-h-[32rem] flex-col justify-between overflow-hidden rounded-xl bg-event-ink p-8 text-event-on-ink md:flex">
        <div className="flex items-center gap-3 text-lg font-bold">
          <RiCalendarEventLine
            aria-hidden="true"
            className="size-6 text-event-accent"
          />
          Edge Event
        </div>
        <div className="relative">
          <p className="max-w-[11ch] text-5xl font-bold leading-tight tracking-tight">
            Điều hành sự kiện
          </p>
          <p className="mt-4 max-w-[32ch] leading-relaxed text-event-accent">
            Quản lý lịch, theo dõi đăng ký và check-in tại cổng.
          </p>
        </div>
      </div>
      <Card className="mx-auto w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1
              id="admin-login-heading"
              className="text-2xl font-bold tracking-tight"
            >
              Đăng nhập Edge Event
            </h1>
          </CardTitle>
          <CardDescription>
            Dùng tài khoản nội bộ do Admin cấp. Hệ thống mở đúng không gian theo
            vai trò của bạn.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            id="admin-login"
            ref={formRef}
            aria-labelledby="admin-login-heading"
            aria-busy={pending}
            noValidate
            onSubmit={handleSubmit}
            className="flex flex-col gap-6"
          >
            {state.status === "error" ? (
              <Alert variant="destructive" tabIndex={-1}>
                <AlertTitle>Chưa thể đăng nhập</AlertTitle>
                <AlertDescription>{state.message}</AlertDescription>
              </Alert>
            ) : null}
            {state.status === "invalid" ? (
              <p role="alert" className="text-sm text-destructive">
                Vui lòng kiểm tra các trường được đánh dấu.
              </p>
            ) : null}
            <FieldGroup>
              <Field data-invalid={!!errors.email} data-disabled={pending}>
                <FieldLabel htmlFor="admin-email">
                  Email hoặc tên đăng nhập
                </FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <RiMailLine aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="admin-email"
                    name="email"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={values.email}
                    disabled={pending}
                    aria-invalid={!!errors.email}
                    aria-describedby={
                      errors.email ? "admin-email-error" : undefined
                    }
                    onChange={(event) =>
                      setValues((previous) => ({
                        ...previous,
                        email: event.target.value,
                      }))
                    }
                  />
                </InputGroup>
                {errors.email ? (
                  <FieldError id="admin-email-error">{errors.email}</FieldError>
                ) : null}
              </Field>
              <Field data-invalid={!!errors.password} data-disabled={pending}>
                <FieldLabel htmlFor="admin-password">Mật khẩu</FieldLabel>
                <InputGroup>
                  <InputGroupAddon>
                    <RiLockLine aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="admin-password"
                    name="password"
                    type={visible ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    disabled={pending}
                    value={values.password}
                    aria-invalid={!!errors.password}
                    aria-describedby={`admin-password-help${errors.password ? " admin-password-error" : ""}`}
                    onChange={(event) =>
                      setValues((previous) => ({
                        ...previous,
                        password: event.target.value,
                      }))
                    }
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-sm"
                      aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      aria-pressed={visible}
                      disabled={pending}
                      onClick={() => setVisible((previous) => !previous)}
                    >
                      {visible ? (
                        <RiEyeOffLine aria-hidden="true" />
                      ) : (
                        <RiEyeLine aria-hidden="true" />
                      )}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                <FieldDescription id="admin-password-help">
                  Mật khẩu có ít nhất 8 ký tự.
                </FieldDescription>
                {errors.password ? (
                  <FieldError id="admin-password-error">
                    {errors.password}
                  </FieldError>
                ) : null}
              </Field>
            </FieldGroup>
            <p role="status" className="sr-only">
              {pending ? "Đang đăng nhập và kiểm tra phiên của bạn…" : ""}
            </p>
          </form>
        </CardContent>
        <CardFooter>
          <Button
            type="submit"
            form="admin-login"
            size="lg"
            className="w-full"
            disabled={pending}
          >
            {pending ? (
              <Spinner aria-hidden="true" data-icon="inline-start" />
            ) : (
              <RiLoginBoxLine aria-hidden="true" data-icon="inline-start" />
            )}
            {pending ? "Đang đăng nhập…" : "Đăng nhập"}
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
