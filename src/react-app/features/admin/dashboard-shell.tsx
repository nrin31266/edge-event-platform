import { Link, useLocation } from "react-router";
import {
  RiCalendarEventLine,
  RiExternalLinkLine,
  RiLayoutGridLine,
  RiExpandUpDownLine,
  RiLogoutBoxRLine,
  RiBarChart2Line,
  RiTeamLine,
} from "@remixicon/react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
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
  useSidebar,
} from "@/components/ui/sidebar";
import type { AdminUser } from "./access";
import { useEffect, type ReactNode } from "react";
import { LogoutButton } from "./logout-button";

function CloseMobileNavigation() {
  const location = useLocation();
  const { setOpenMobile } = useSidebar();
  // biome-ignore lint/correctness/useExhaustiveDependencies: close the drawer after navigation while retaining the shell.
  useEffect(() => {
    setOpenMobile(false);
  }, [location.pathname, location.search, setOpenMobile]);
  return null;
}

export function DashboardShell({
  user,
  section = "dashboard",
  blocked = false,
  mode = "admin",
  children,
  onSignOut,
  signingOut = false,
}: {
  user: AdminUser;
  mode?: "admin" | "staff";
  section?: "dashboard" | "events" | "analytics" | "staff";
  blocked?: boolean;
  children?: ReactNode;
  onSignOut?: () => Promise<void>;
  signingOut?: boolean;
}) {
  return (
    <SidebarProvider className="workspace">
      <CloseMobileNavigation />
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only"
      >
        Đến nội dung chính
      </a>
      {/* The mobile sidebar portals outside the hidden protected wrapper.
          Remove only navigation while blocked; keep the form owner below. */}
      {blocked ? null : (
        <Sidebar collapsible="icon">
          <SidebarHeader className="px-4 py-5 group-data-[collapsible=icon]:px-2">
            <Link
              to={mode === "staff" ? "/staff" : "/admin"}
              aria-label="Edge Event"
              className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground group-data-[collapsible=icon]:size-8">
                <RiCalendarEventLine className="size-6" aria-hidden="true" />
              </span>
              <span className="flex flex-col group-data-[collapsible=icon]:hidden">
                <strong className="text-base">Edge Event</strong>
              </span>
            </Link>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <nav
                  aria-label={
                    mode === "staff"
                      ? "Điều hướng vận hành"
                      : "Điều hướng quản trị"
                  }
                >
                  <SidebarMenu>
                    {mode === "staff" ? (
                      <SidebarMenuItem>
                        <SidebarMenuButton
                          render={<Link to="/staff" />}
                          aria-label="Sự kiện được giao"
                          tooltip="Sự kiện được giao"
                          isActive
                        >
                          <RiCalendarEventLine aria-hidden="true" />
                          <span>Sự kiện được giao</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ) : (
                      <>
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            render={<Link to="/admin" />}
                            aria-label="Tổng quan"
                            tooltip="Tổng quan"
                            isActive={section === "dashboard"}
                            aria-current={
                              section === "dashboard" ? "page" : undefined
                            }
                          >
                            <RiLayoutGridLine aria-hidden="true" />
                            <span>Tổng quan</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            render={<Link to="/admin/events" />}
                            aria-label="Sự kiện"
                            tooltip="Sự kiện"
                            isActive={section === "events"}
                            aria-current={
                              section === "events" ? "page" : undefined
                            }
                          >
                            <RiCalendarEventLine aria-hidden="true" />
                            <span>Sự kiện</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            render={<Link to="/admin/analytics" />}
                            aria-label="Thống kê"
                            tooltip="Thống kê"
                            isActive={section === "analytics"}
                            aria-current={
                              section === "analytics" ? "page" : undefined
                            }
                          >
                            <RiBarChart2Line aria-hidden="true" />
                            <span>Thống kê</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            render={<Link to="/admin/staff" />}
                            aria-label="Nhân sự"
                            tooltip="Nhân sự"
                            isActive={section === "staff"}
                            aria-current={
                              section === "staff" ? "page" : undefined
                            }
                          >
                            <RiTeamLine aria-hidden="true" />
                            <span>Nhân sự</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      </>
                    )}
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        aria-label="Sự kiện công khai"
                        tooltip="Sự kiện công khai"
                        render={<Link to="/events" />}
                      >
                        <RiExternalLinkLine aria-hidden="true" />
                        <span>Sự kiện công khai</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </nav>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="gap-3 p-3 group-data-[collapsible=icon]:p-2">
            <Separator />
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<SidebarMenuButton size="lg" />}
                aria-label={`Tài khoản ${user.name}`}
              >
                <Avatar className="size-8 shrink-0 rounded-lg">
                  <AvatarFallback className="rounded-lg bg-primary/10 text-primary">
                    {user.name.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="grid min-w-0 flex-1 text-left group-data-[collapsible=icon]:hidden">
                  <span className="truncate font-medium">{user.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {user.role === "staff" ? "Staff" : "Admin"}
                  </span>
                </span>
                <RiExpandUpDownLine
                  aria-hidden="true"
                  className="ml-auto size-4 group-data-[collapsible=icon]:hidden"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="end"
                className="min-w-60 rounded-xl bg-popover"
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="break-all">
                    {user.email}
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                {mode === "admin" ? (
                  <LogoutButton menuItem />
                ) : (
                  <DropdownMenuItem
                    closeOnClick={false}
                    disabled={signingOut}
                    onClick={() => void onSignOut?.()}
                  >
                    <RiLogoutBoxRLine aria-hidden="true" />
                    {signingOut ? "Đang đăng xuất…" : "Đăng xuất"}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>
      )}
      <SidebarInset className="min-w-0">
        <header className="flex h-16 shrink-0 items-center gap-4 border-b bg-background px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <SidebarTrigger
              aria-label={
                mode === "staff"
                  ? "Mở hoặc đóng menu vận hành"
                  : "Mở hoặc đóng menu quản trị"
              }
            />
            <Separator
              orientation="vertical"
              className="h-5 data-vertical:self-center"
            />
            <span className="text-sm font-medium">
              {mode === "staff"
                ? "Vận hành tại cổng"
                : section === "events"
                  ? "Quản lý sự kiện"
                  : section === "analytics"
                    ? "Thống kê tham dự"
                    : section === "staff"
                      ? "Quản lý nhân viên"
                      : "Tổng quan"}
            </span>
          </div>
        </header>
        <div
          id="main-content"
          className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-5 py-7 sm:px-8 sm:py-8"
        >
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
