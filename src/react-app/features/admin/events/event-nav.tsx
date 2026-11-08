import {
  RiInformationLine,
  RiGroupLine,
  RiBarChart2Line,
  RiTeamLine,
} from "@remixicon/react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";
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
        {
          key: "detail",
          label: "Thông tin",
          icon: RiInformationLine,
          href: adminEventHref(id),
        },
        {
          key: "registrations",
          label: "Người đăng ký",
          icon: RiGroupLine,
          href: adminEventHref(id, "registrations"),
        },
        {
          key: "analytics",
          label: "Thống kê",
          icon: RiBarChart2Line,
          href: adminEventHref(id, "analytics"),
        },
        {
          key: "staff",
          label: "Nhân sự",
          icon: RiTeamLine,
          href: adminEventHref(id, "staff"),
        },
      ].map(({ key, label, href, icon: Icon }) => (
        <Link
          key={key}
          to={href}
          aria-current={active === key ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary sm:px-4",
            active === key && "bg-accent text-accent-foreground",
          )}
        >
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
