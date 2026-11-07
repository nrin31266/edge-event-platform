import {
  RiCalendarEventLine,
  RiExternalLinkLine,
  RiLayoutGridLine,
  RiShieldCheckLine,
  RiBarChart2Line,
  RiTeamLine,
} from "@remixicon/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import type { AdminUser } from "./access";
import type { ReactNode } from "react";
import { LogoutButton } from "./logout-button";

export function DashboardShell({
  user,
  section = "dashboard",
  blocked = false,
  children,
}: {
  user: AdminUser;
  section?: "dashboard" | "events" | "analytics" | "staff";
  blocked?: boolean;
  children?: ReactNode;
}) {
  return (
    <SidebarProvider>
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only"
      >
        Đến nội dung chính
      </a>
      {/* The mobile sidebar portals outside the hidden protected wrapper.
          Remove only navigation while blocked; keep the form owner below. */}
      {blocked ? null : (
        <Sidebar collapsible="offcanvas">
          <SidebarHeader className="p-6">
            <a
              href="/admin"
              className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <RiCalendarEventLine className="size-6" aria-hidden="true" />
              </span>
              <span className="flex flex-col">
                <strong className="text-base">Edge Event</strong>
                <span className="text-xs text-muted-foreground">
                  Không gian quản trị
                </span>
              </span>
            </a>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <nav aria-label="Điều hướng quản trị">
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        render={<a href="/admin" />}
                        isActive={section === "dashboard"}
                        aria-current={
                          section === "dashboard" ? "page" : undefined
                        }
                      >
                        <RiLayoutGridLine aria-hidden="true" />
                        <span>Dashboard</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        render={<a href="/admin/events" />}
                        isActive={section === "events"}
                        aria-current={section === "events" ? "page" : undefined}
                      >
                        <RiCalendarEventLine aria-hidden="true" />
                        <span>Quản lý sự kiện</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        render={<a href="/admin/analytics" />}
                        isActive={section === "analytics"}
                        aria-current={
                          section === "analytics" ? "page" : undefined
                        }
                      >
                        <RiBarChart2Line aria-hidden="true" />
                        <span>Thống kê tham dự</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        render={<a href="/admin/staff" />}
                        isActive={section === "staff"}
                        aria-current={section === "staff" ? "page" : undefined}
                      >
                        <RiTeamLine aria-hidden="true" />
                        <span>Quản lý nhân viên</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem>
                      <SidebarMenuButton render={<a href="/events" />}>
                        <RiExternalLinkLine aria-hidden="true" />
                        <span>Sự kiện công khai</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </nav>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="gap-3 p-6">
            <Separator />
            <Badge variant="secondary">
              <RiShieldCheckLine aria-hidden="true" data-icon="inline-start" />
              Admin
            </Badge>
            <p className="break-words text-sm font-medium">{user.name}</p>
            <p className="break-all text-xs text-muted-foreground">
              {user.email}
            </p>
          </SidebarFooter>
        </Sidebar>
      )}
      <SidebarInset className="min-w-0">
        <header className="flex min-h-20 flex-wrap items-center justify-between gap-4 border-b px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <SidebarTrigger aria-label="Mở hoặc đóng menu quản trị" />
            <Separator orientation="vertical" className="h-5" />
            <span className="text-sm font-medium">
              {section === "events"
                ? "Quản lý sự kiện"
                : section === "analytics"
                  ? "Thống kê tham dự"
                  : section === "staff"
                    ? "Quản lý nhân viên"
                    : "Dashboard"}
            </span>
          </div>
          <LogoutButton />
        </header>
        <div
          id="main-content"
          className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-5 py-10 sm:px-8 sm:py-12"
        >
          {children || (
            <>
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">
                  Edge Event Platform
                </p>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                  Chào mừng, <span className="break-words">{user.name}</span>
                </h1>
                <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
                  Bạn đã đăng nhập vào khu vực dành cho quản trị viên.
                </p>
              </div>
              <Empty className="min-h-80 border bg-muted/30">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <RiLayoutGridLine aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>Không gian quản trị đã sẵn sàng</EmptyTitle>
                  <EmptyDescription>
                    Tạo bản nháp, cập nhật lịch và xem danh sách người đăng ký
                    trong phần quản lý sự kiện. Xem đăng ký, check-in và kết quả
                    quét vé trong phần thống kê tham dự.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button
                    nativeButton={false}
                    render={<a href="/admin/events" />}
                  >
                    <RiCalendarEventLine
                      aria-hidden="true"
                      data-icon="inline-start"
                    />
                    Quản lý sự kiện
                  </Button>
                </EmptyContent>
              </Empty>
            </>
          )}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
