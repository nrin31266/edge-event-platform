import {
  RiCalendarEventLine,
  RiExternalLinkLine,
  RiLayoutGridLine,
  RiShieldCheckLine,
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
import { LogoutButton } from "./logout-button";

export function DashboardShell({ user }: { user: AdminUser }) {
  return (
    <SidebarProvider>
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-4 z-50 rounded-lg bg-primary px-4 py-3 text-primary-foreground focus:not-sr-only"
      >
        Đến nội dung chính
      </a>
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
                      isActive
                      aria-current="page"
                    >
                      <RiLayoutGridLine aria-hidden="true" />
                      <span>Dashboard</span>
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
      <SidebarInset className="min-w-0">
        <header className="flex min-h-20 flex-wrap items-center justify-between gap-4 border-b px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <SidebarTrigger aria-label="Mở hoặc đóng menu quản trị" />
            <Separator orientation="vertical" className="h-5" />
            <span className="text-sm font-medium">Dashboard</span>
          </div>
          <LogoutButton />
        </header>
        <div
          id="main-content"
          className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-5 py-10 sm:px-8 sm:py-12"
        >
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">Edge Event Platform</p>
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
                Quản lý sự kiện và phân tích tham dự sẽ được bổ sung trong các
                phiên bản tiếp theo. Hiện tại, bạn có thể xem website sự kiện
                công khai.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button nativeButton={false} render={<a href="/events" />}>
                <RiCalendarEventLine
                  aria-hidden="true"
                  data-icon="inline-start"
                />
                Xem trang sự kiện
              </Button>
            </EmptyContent>
          </Empty>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
