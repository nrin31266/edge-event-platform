import { Link } from "react-router";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { RiCalendarEventLine, RiShieldKeyholeLine } from "@remixicon/react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { WorkspaceLoading } from "@/components/workspace-loading";
import type { AdminRoute } from "./access";
import { useAdminAccess } from "./use-admin-access";
import { EventManagement } from "./events/event-management";
import { authClient } from "./auth-client";
import { DashboardShell } from "./dashboard-shell";
import { LoginPage } from "./login-page";
import { LogoutButton } from "./logout-button";
import { StaffManagementPage } from "./staff/staff-page";
import { AdminLoading } from "./events/event-ui";
import { DashboardPage } from "./dashboard-page";
import { loginHref, roleDestination } from "./login-navigation";

const AnalyticsPage = lazy(() =>
  import("./analytics/analytics-page").then((module) => ({
    default: module.AnalyticsPage,
  })),
);
import { AdminMutationAccess, AdminSessionReset } from "./mutation-access";

function SessionLoading({
  retained = false,
  login = false,
}: {
  retained?: boolean;
  login?: boolean;
}) {
  return (
    <main id={retained ? undefined : "main-content"}>
      <WorkspaceLoading login={login} />
    </main>
  );
}

export function AdminArea({ route }: { route: AdminRoute }) {
  const query = authClient.useSession();
  const { refetch } = query;
  const [restoring, setRestoring] = useState(false);
  const [, tick] = useState(0);
  const { access, expiresAt, invalidate } = useAdminAccess(query);
  const blocked = restoring || access.kind !== "admin";
  const canMutate = useCallback(
    () =>
      !blocked &&
      expiresAt !== null &&
      expiresAt > Date.now() &&
      document.visibilityState !== "hidden",
    [blocked, expiresAt],
  );
  const redirect =
    (access.kind === "admin" || access.kind === "forbidden") &&
    route === "login"
      ? roleDestination(
          access.user.role,
          new URLSearchParams(window.location.search).get("next"),
        )
      : access.kind === "anonymous" && route !== "login"
        ? loginHref(window.location.pathname + window.location.search)
        : null;

  useEffect(() => {
    document.title =
      route === "login"
        ? "Đăng nhập | Edge Event"
        : route === "events"
          ? "Quản lý sự kiện | Edge Event"
          : route === "analytics"
            ? "Thống kê tham dự | Edge Event"
            : route === "staff"
              ? "Quản lý nhân viên | Edge Event"
              : "Dashboard | Edge Event";
  }, [route]);
  useEffect(() => {
    if (redirect && !restoring) window.location.replace(redirect);
  }, [redirect, restoring]);
  useEffect(() => {
    if (expiresAt === null || expiresAt <= Date.now()) return;
    const timer = window.setTimeout(
      () => {
        tick((value) => value + 1);
        void refetch();
      },
      Math.min(expiresAt - Date.now() + 1, 2_147_483_647),
    );
    return () => window.clearTimeout(timer);
  }, [expiresAt, refetch]);
  useEffect(() => {
    // Close the gate synchronously, before a snapshot or another DOM event.
    // A cancelled/older refresh must not release a newer visibility/BFCache lock.
    let revision = 0;
    const hide = () => {
      revision++;
      flushSync(() => setRestoring(true));
    };
    const revalidate = () => {
      hide();
      const request = revision;
      const finish = () => {
        if (request === revision) setRestoring(false);
      };
      void refetch().then(finish, finish);
    };
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) revalidate();
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") hide();
      else if (document.visibilityState === "visible") revalidate();
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", show);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      revision++;
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [refetch]);

  if (
    (access.kind === "admin" ||
      access.kind === "revalidating" ||
      access.kind === "interrupted") &&
    route !== "login"
  )
    return (
      <>
        {access.kind === "interrupted" ? (
          <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center gap-5 px-5">
            <Alert variant="destructive">
              <AlertTitle>Chưa thể xác minh lại phiên</AlertTitle>
              <AlertDescription>
                Kết nối tạm thời gián đoạn. Bản nháp và thao tác đang xử lý được
                giữ nguyên; khu vực quản trị tạm khóa đến khi phiên được xác
                minh lại.
              </AlertDescription>
            </Alert>
            <Button
              onClick={() => {
                void refetch();
              }}
            >
              Thử lại
            </Button>
          </main>
        ) : blocked ? (
          <SessionLoading retained />
        ) : null}
        <div
          hidden={blocked}
          inert={blocked}
          aria-hidden={blocked || undefined}
          onClickCapture={(event) => {
            if (!canMutate()) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
          onSubmitCapture={(event) => {
            if (!canMutate()) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
        >
          {/* Same Admin: preserve the React owner, including pending saves.
              Different Admin: discard all private state before showing it. */}
          <AdminMutationAccess.Provider key={access.user.id} value={canMutate}>
            <AdminSessionReset.Provider value={invalidate}>
              <DashboardShell
                user={access.user}
                blocked={blocked}
                section={
                  route === "events" ||
                  route === "analytics" ||
                  route === "staff"
                    ? route
                    : "dashboard"
                }
              >
                {route === "dashboard" ? <DashboardPage /> : null}
                {route === "events" ? <EventManagement /> : null}
                {route === "staff" ? <StaffManagementPage /> : null}
                {route === "analytics" ? (
                  <Suspense fallback={<AdminLoading />}>
                    <AnalyticsPage />
                  </Suspense>
                ) : null}
              </DashboardShell>
            </AdminSessionReset.Provider>
          </AdminMutationAccess.Provider>
        </div>
      </>
    );
  if (
    restoring ||
    access.kind === "loading" ||
    access.kind === "revalidating" ||
    access.kind === "interrupted" ||
    redirect
  )
    return <SessionLoading login={route === "login"} />;
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only"
      >
        Đến nội dung chính
      </a>
      <header className="border-b px-5 py-5 sm:px-8">
        <Link
          to="/events"
          className="mx-auto flex max-w-6xl items-center gap-3 rounded-lg font-semibold focus-visible:outline-2 focus-visible:outline-primary"
        >
          <RiCalendarEventLine
            aria-hidden="true"
            className="size-6 text-primary"
          />
          Edge Event Platform
        </Link>
      </header>
      {access.kind === "anonymous" ? (
        <LoginPage
          onSuccess={() => {
            void refetch();
          }}
        />
      ) : (
        <main
          id="main-content"
          className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-6 px-5 py-12"
        >
          <RiShieldKeyholeLine
            aria-hidden="true"
            className="size-10 text-primary"
          />
          <h1 className="text-3xl font-semibold tracking-tight">
            {access.kind === "forbidden"
              ? "Bạn chưa có quyền quản trị"
              : "Chưa thể kiểm tra phiên"}
          </h1>
          <Alert variant={access.kind === "error" ? "destructive" : "default"}>
            <AlertTitle>
              {access.kind === "forbidden"
                ? "Tài khoản Staff"
                : "Kết nối chưa hoàn tất"}
            </AlertTitle>
            <AlertDescription>
              {access.kind === "forbidden"
                ? `Bạn đang đăng nhập bằng ${access.user.email}. Dashboard chỉ dành cho Admin. Bạn có thể đăng xuất để dùng tài khoản khác.`
                : "Vui lòng kiểm tra kết nối và thử lại. Nội dung quản trị sẽ chỉ hiển thị sau khi phiên được xác minh."}
            </AlertDescription>
          </Alert>
          <div className="flex flex-wrap gap-3">
            {access.kind === "forbidden" ? (
              <Button nativeButton={false} render={<Link to="/staff" />}>
                Về không gian Staff
              </Button>
            ) : null}
            {access.kind === "error" ? (
              <Button
                onClick={() => {
                  void refetch();
                }}
              >
                Thử lại
              </Button>
            ) : (
              <LogoutButton />
            )}
            <Button
              variant="ghost"
              nativeButton={false}
              render={<Link to="/events" />}
            >
              Về trang sự kiện
            </Button>
          </div>
        </main>
      )}
    </div>
  );
}
