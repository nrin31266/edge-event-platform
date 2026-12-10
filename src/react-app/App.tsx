import { Link, useLocation } from "react-router";
import { WorkspaceLoading } from "@/components/workspace-loading";
import { RiCalendarEventLine } from "@remixicon/react";
import { EventDetailPage } from "@/features/events/event-detail-page";
import { EventEmpty } from "@/features/events/event-feedback";
import { EventListPage } from "@/features/events/event-list-page";
import { RegistrationPage } from "@/features/registration/registration-page";
import { lazy, Suspense, useEffect } from "react";
import { parseTicketRoute } from "@/features/tickets/navigation";
import { parseEventRoute } from "@/features/events/navigation";
import { parseAdminRoute } from "@/features/admin/access";

const AdminArea = lazy(() =>
  import("@/features/admin/admin-area").then((module) => ({
    default: module.AdminArea,
  })),
);

const TicketPage = lazy(() =>
  import("@/features/tickets/ticket-page").then((module) => ({
    default: module.TicketPage,
  })),
);

const StaffPage = lazy(() => import("@/features/checkin/staff-page"));

export default function App() {
  useLocation();
  if (/^\/admin\/login\/?$/.test(window.location.pathname))
    return <LegacyLoginRedirect />;
  if (/^\/staff(?:\/|$)/.test(window.location.pathname)) {
    return (
      <Suspense fallback={<WorkspaceLoading />}>
        <StaffPage />
      </Suspense>
    );
  }
  return <PublicApp />;
}

function LegacyLoginRedirect() {
  useEffect(() => {
    window.location.replace(`/login${window.location.search}`);
  }, []);
  return (
    <p role="status" className="p-6">
      Đang mở trang đăng nhập…
    </p>
  );
}

function PublicApp() {
  const url = new URL(window.location.href);
  const adminRoute = parseAdminRoute(url);
  const ticketRoute = parseTicketRoute(url);
  const route = parseEventRoute(url);
  if (adminRoute) {
    return (
      <Suspense fallback={<WorkspaceLoading login={adminRoute === "login"} />}>
        <AdminArea route={adminRoute} />
      </Suspense>
    );
  }
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only"
      >
        Đến nội dung chính
      </a>
      <header className="border-b bg-card">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-2 px-5 py-4 sm:gap-3 sm:px-8">
          <Link
            to="/events"
            aria-label="Edge Event Platform — Trang chủ"
            className="flex items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:gap-3"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <RiCalendarEventLine aria-hidden="true" className="size-6" />
            </span>
            <span className="flex flex-col">
              <span className="font-bold leading-tight tracking-tight sm:text-lg">
                Edge Event
              </span>
            </span>
          </Link>
          <nav
            aria-label="Điều hướng chính"
            className="flex flex-wrap items-center gap-1 sm:gap-3"
          >
            <Link
              to="/events"
              aria-current={route.kind === "list" ? "page" : undefined}
              className="rounded-lg px-3 py-3 text-sm font-bold aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:px-4"
            >
              Sự kiện
            </Link>
            <Link
              to="/login"
              className="rounded-lg border px-3 py-3 text-sm font-bold hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary sm:px-4"
            >
              Đăng nhập
            </Link>
          </nav>
        </div>
      </header>
      <main
        id="main-content"
        className="mx-auto w-full max-w-7xl flex-1 px-5 pt-6 sm:px-8 sm:pt-8"
      >
        {ticketRoute ? (
          <Suspense
            fallback={
              <p role="status" className="py-10 text-muted-foreground">
                Đang tải trang vé…
              </p>
            }
          >
            <TicketPage {...ticketRoute} />
          </Suspense>
        ) : route.kind === "list" ? (
          <EventListPage page={route.page} />
        ) : route.kind === "registration" ? (
          <RegistrationPage
            key={route.slug}
            slug={route.slug}
            page={route.page}
          />
        ) : route.kind === "detail" ? (
          <EventDetailPage
            key={route.slug}
            slug={route.slug}
            page={route.page}
          />
        ) : (
          <div className="flex flex-col gap-6 py-10">
            <h1 className="text-3xl font-semibold">Không tìm thấy trang</h1>
            <EventEmpty
              title="Đường dẫn không tồn tại"
              description="Hãy quay về danh sách để khám phá các sự kiện trên nền tảng."
              href="/events"
            />
          </div>
        )}
      </main>
      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-3 px-5 py-6 text-xs text-muted-foreground sm:px-8">
          <p>Edge Event Platform</p>
        </div>
      </footer>
    </div>
  );
}
