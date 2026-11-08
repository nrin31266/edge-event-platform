import { RiCalendarEventLine } from "@remixicon/react";
import { useLocation } from "react-router";
import { AdminEventList } from "./event-list";
import { AdminEventDetail } from "./event-detail";
import { AdminEventForm } from "./event-form";
import { AdminHeading } from "../admin-ui";
import { parseAdminEventRoute } from "./navigation";

export function EventManagement() {
  const location = useLocation();
  const route = parseAdminEventRoute(
    new URL(location.pathname + location.search, window.location.origin),
  );
  if (!route) return null;
  if (route.kind === "list")
    return <AdminEventList page={route.page} status={route.status} />;
  if (route.kind === "create")
    return (
      <>
        <AdminHeading
          title="Tạo sự kiện"
          icon={RiCalendarEventLine}
          description="Điền thông tin, xem trước rồi lưu bản nháp hoặc công bố ngay."
        />
        <AdminEventForm />
      </>
    );
  return (
    <AdminEventDetail
      key={route.id}
      id={route.id}
      tab={route.kind}
      page={route.kind === "registrations" ? route.page : 1}
    />
  );
}
