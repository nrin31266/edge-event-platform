import { Link } from "react-router";
import { cn } from "@/lib/utils";
import { analyticsHref } from "../analytics/navigation";
import { adminEventHref } from "./navigation";

export function EventNav({
  id,
  active,
}: {
  id: string;
  active: "detail" | "registrations" | "analytics" | "staff";
}) {
  return (
    <nav
      aria-label="Không gian sự kiện"
      className="grid grid-cols-2 gap-1 border-b pb-3 sm:flex sm:flex-wrap sm:gap-2"
    >
      {[
        { key: "detail", label: "Thông tin", href: adminEventHref(id) },
        {
          key: "registrations",
          label: "Người đăng ký",
          href: adminEventHref(id, "registrations"),
        },
        { key: "analytics", label: "Thống kê", href: analyticsHref(id) },
        { key: "staff", label: "Nhân sự", href: adminEventHref(id, "staff") },
      ].map((item) => (
        <Link
          key={item.key}
          to={item.href}
          aria-current={active === item.key ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary sm:px-4",
            active === item.key && "bg-accent text-accent-foreground",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
