import { type FormEvent, useCallback, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { postJson, request, RequestError } from "./api";
import { StaffScanner } from "./staff-scanner";

type User = { name: string; role: string };
type Session = { user: User } | null;

export default function StaffPage() {
  const [user, setUser] = useState<User>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const onExpired = useCallback(() => {
    setUser(undefined);
    setError("Phiên đã hết hạn. Hãy đăng nhập lại.");
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    request<Session>("/api/auth/get-session", { signal: controller.signal })
      .then((session) => setUser(session?.user))
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Không thể kiểm tra phiên đăng nhập.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const session = await postJson<{ user: User }>(
        "/api/auth/sign-in/email",
        {
          email: fields.get("email"),
          password: fields.get("password"),
        },
      );
      setUser(session.user);
    } catch (cause) {
      setError(
        cause instanceof RequestError && cause.status === 401
          ? "Email hoặc mật khẩu không đúng."
          : "Không thể đăng nhập lúc này.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await postJson("/api/auth/sign-out", {});
      setUser(undefined);
    } catch {
      setError("Không thể đăng xuất lúc này.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      lang="vi"
      className="mx-auto flex min-h-svh max-w-xl items-start p-4 sm:p-8"
    >
      <Card className="w-full">
        <CardHeader>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Edge Event Platform
          </p>
          <CardTitle>
            <h1 className="text-2xl">Soát vé tại cổng</h1>
          </CardTitle>
          <CardDescription>
            {user
              ? `${user.name} · ${user.role}`
              : "Đăng nhập bằng tài khoản Staff hoặc Admin."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {user ? (
            <>
              {user.role === "staff" || user.role === "admin" ? (
                <StaffScanner onExpired={onExpired} />
              ) : (
                <Alert variant="destructive">
                  <AlertDescription>
                    Tài khoản không có quyền soát vé.
                  </AlertDescription>
                </Alert>
              )}
              <Button variant="ghost" disabled={busy} onClick={signOut}>
                Đăng xuất
              </Button>
            </>
          ) : (
            <form onSubmit={signIn}>
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel htmlFor="staff-email">Email</FieldLabel>
                  <Input
                    id="staff-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="staff-password">Mật khẩu</FieldLabel>
                  <Input
                    id="staff-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                </Field>
                <Button type="submit" disabled={busy}>
                  {busy ? "Đang xử lý…" : "Đăng nhập"}
                </Button>
              </FieldGroup>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
