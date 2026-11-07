import { WorkspaceLoading } from "@/components/workspace-loading";
import { AdminLoading } from "../admin/events/event-ui";
import { Link } from "react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { loginHref } from "../admin/login-navigation";
import { DashboardShell } from "../admin/dashboard-shell";
import { StaffWorkspace } from "./staff-workspace";
import { postJson, request } from "./api";

const userSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  email: z.string().email(),
  role: z.enum(["admin", "staff"]),
});
const sessionSchema = z
  .object({
    user: userSchema,
    session: z.object({ expiresAt: z.iso.datetime({ offset: true }) }),
  })
  .nullable();
type User = z.infer<typeof userSchema>;

export default function StaffPage() {
  const [user, setUser] = useState<User>();
  const [expiresAt, setExpiresAt] = useState(0);
  const [busy, setBusy] = useState(true);
  const [blocked, setBlocked] = useState(true);
  const [error, setError] = useState("");
  const revision = useRef(0);
  const onExpired = useCallback(() => {
    revision.current++;
    setBusy(false);
    setUser(undefined);
    setExpiresAt(0);
    setBlocked(true);
    setError("Phiên đã hết hạn. Hãy đăng nhập lại.");
    window.location.replace(
      loginHref(window.location.pathname + window.location.search),
    );
  }, []);
  const verify = useCallback(async () => {
    const current = ++revision.current;
    setBlocked(true);
    setBusy(true);
    try {
      const session = sessionSchema.parse(
        await request<unknown>("/api/auth/get-session"),
      );
      if (current !== revision.current) return;
      if (session && Date.parse(session.session.expiresAt) > Date.now()) {
        setUser(session.user);
        setExpiresAt(Date.parse(session.session.expiresAt));
        setBlocked(false);
        setError("");
      } else {
        setUser(undefined);
        setExpiresAt(0);
        window.location.replace(
          loginHref(window.location.pathname + window.location.search),
        );
      }
    } catch {
      if (current === revision.current)
        setError(
          "Không thể kiểm tra phiên đăng nhập. Tải lại để xác minh trước khi tiếp tục.",
        );
    } finally {
      if (current === revision.current) setBusy(false);
    }
  }, []);
  useEffect(() => {
    document.title = "Không gian Staff | Edge Event";
    void verify();
    const hide = () => {
      revision.current++;
      setBlocked(true);
    };
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) void verify();
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") hide();
      else void verify();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    return () => {
      revision.current++;
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
    };
  }, [verify]);
  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setTimeout(
      onExpired,
      Math.min(Math.max(0, expiresAt - Date.now()), 2147483647),
    );
    return () => window.clearTimeout(timer);
  }, [expiresAt, onExpired]);
  async function signOut() {
    revision.current++;
    setBlocked(true);
    setBusy(true);
    setError("");
    try {
      await postJson("/api/auth/sign-out", {});
      setUser(undefined);
      setExpiresAt(0);
      window.location.replace("/login");
    } catch {
      setError(
        "Không thể xác nhận đăng xuất. Kiểm tra lại phiên trước khi tiếp tục.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (user)
    return (
      <DashboardShell
        mode="staff"
        user={user}
        onSignOut={signOut}
        signingOut={busy}
      >
        {user.role === "admin" ? (
          <Button
            className="self-start"
            variant="outline"
            nativeButton={false}
            render={<Link to="/admin" />}
          >
            Về quản trị
          </Button>
        ) : null}
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Chưa thể tiếp tục</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {blocked ? (
          <div className="flex flex-col items-start gap-4">
            {busy ? (
              <AdminLoading layout="cards" />
            ) : (
              <p role="status">Bàn soát vé đang khóa.</p>
            )}
            <Button onClick={() => void verify()} disabled={busy}>
              Kiểm tra lại phiên
            </Button>
          </div>
        ) : (
          <StaffWorkspace
            key={`${user.id}:${window.location.pathname}`}
            onExpired={onExpired}
          />
        )}
      </DashboardShell>
    );
  if (busy) return <WorkspaceLoading />;
  return (
    <main
      lang="vi"
      className="mx-auto flex min-h-svh max-w-md flex-col items-start justify-center gap-5 px-5"
    >
      <h1 className="text-2xl font-semibold">
        {busy
          ? "Đang kiểm tra phiên đăng nhập…"
          : "Đăng nhập để mở không gian Staff"}
      </h1>
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Chưa thể tiếp tục</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {!busy ? (
        <>
          <Button onClick={() => void verify()}>Kiểm tra lại phiên</Button>
          <Button
            variant="outline"
            nativeButton={false}
            render={
              <Link
                to={loginHref(
                  window.location.pathname + window.location.search,
                )}
              />
            }
          >
            Đăng nhập lại
          </Button>
        </>
      ) : null}
    </main>
  );
}
