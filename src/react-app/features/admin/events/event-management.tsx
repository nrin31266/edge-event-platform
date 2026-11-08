import { AdminEventList } from "./event-list";
import { AdminEventDetail } from "./event-detail";
import { AdminRegistrations } from "./registrations-page";
import { AdminEventForm } from "./event-form";
import { AdminHeading } from "../admin-ui";
import { parseAdminEventRoute } from "./navigation";

export function EventManagement() {
  const route = parseAdminEventRoute(new URL(window.location.href));
  if (!route) return null;
  if (route.kind === "list")
    return <AdminEventList page={route.page} status={route.status} />;
  if (route.kind === "create")
    return (
      <>
        <AdminHeading title="Tạo sự kiện" />
        <AdminEventForm />
      </>
    );
  if (route.kind === "registrations")
    return (
      <AdminRegistrations key={route.id} id={route.id} page={route.page} />
    );
  return (
    <AdminEventDetail
      key={`${route.id}:${route.kind}`}
      id={route.id}
      edit={route.kind === "edit"}
      staff={route.kind === "staff"}
    />
  );
}
