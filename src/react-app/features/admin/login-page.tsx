import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  RiArrowLeftLine,
  RiEyeLine,
  RiEyeOffLine,
  RiLockLine,
  RiLoginBoxLine,
  RiShieldCheckLine,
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
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Separator } from "@/components/ui/separator";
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
      className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-5 py-10 sm:px-8 sm:py-16 lg:grid-cols-[1fr_1fr] lg:gap-20"
    >
      <section
        className="flex flex-col items-start gap-6"
        aria-labelledby="admin-intro"
      >
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <RiShieldCheckLine className="size-7" aria-hidden="true" />
        </span>
        <h1
          id="admin-intro"
          className="max-w-md text-4xl font-semibold leading-tight tracking-tight sm:text-5xl"
        >
          Không gian dành cho người tổ chức.
        </h1>
        <p className="max-w-md text-base leading-relaxed text-muted-foreground">
          Đăng nhập bằng tài khoản nội bộ để truy cập khu vực quản trị Edge
          Event Platform.
        </p>
        <Separator className="max-w-md" />
        <p className="flex max-w-md items-start gap-3 text-sm leading-relaxed text-muted-foreground">
          <RiLockLine className="mt-1 size-4 shrink-0" aria-hidden="true" />
          Tài khoản được cấp bởi quản trị viên. Nếu bạn cần tham dự sự kiện, hãy
          quay lại danh sách sự kiện công khai.
        </p>
        <Button
          variant="ghost"
          nativeButton={false}
          render={<a href="/events" />}
        >
          <RiArrowLeftLine aria-hidden="true" data-icon="inline-start" />
          Khám phá sự kiện
        </Button>
      </section>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id="admin-login-heading">Đăng nhập quản trị</h2>
          </CardTitle>
          <CardDescription>
            Sử dụng email và mật khẩu của tài khoản nội bộ.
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
                <FieldLabel htmlFor="admin-email">Email</FieldLabel>
                <Input
                  id="admin-email"
                  name="email"
                  type="email"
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
                {errors.email ? (
                  <FieldError id="admin-email-error">{errors.email}</FieldError>
                ) : null}
              </Field>
              <Field data-invalid={!!errors.password} data-disabled={pending}>
                <FieldLabel htmlFor="admin-password">Mật khẩu</FieldLabel>
                <InputGroup>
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
            <p role="status" className="min-h-5 text-sm text-muted-foreground">
              {pending
                ? "Đang đăng nhập và kiểm tra phiên của bạn…"
                : "Chỉ tài khoản Admin có quyền truy cập Dashboard."}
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
