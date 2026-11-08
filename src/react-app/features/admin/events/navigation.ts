import { eventStatusSchema, type EventFilter } from "./api";

export type AdminEventRoute =
  | { kind: "list"; page: number; status: EventFilter }
  | { kind: "create" }
  | { kind: "detail" | "edit" | "staff" | "analytics"; id: string }
  | { kind: "registrations"; id: string; page: number };

export function adminEventHref(id: string, action = "") {
  return `/admin/events/${encodeURIComponent(id)}${action ? `/${action}` : ""}`;
}
export function parseAdminEventRoute(url: URL): AdminEventRoute | null {
  const rawPage = url.searchParams.get("page") ?? "1";
  const page =
    /^\d+$/.test(rawPage) &&
    Number.isSafeInteger(Number(rawPage)) &&
    Number(rawPage) > 0
      ? Number(rawPage)
      : 1;
  if (/^\/admin\/events\/?$/.test(url.pathname)) {
    const status = eventStatusSchema.safeParse(url.searchParams.get("status"));
    return {
      kind: "list",
      page,
      status:
        url.searchParams.get("status") === "deleted"
          ? "deleted"
          : status.success
            ? status.data
            : "all",
    };
  }
  if (/^\/admin\/events\/new\/?$/.test(url.pathname)) return { kind: "create" };
  const match =
    /^\/admin\/events\/([^/]+)(?:\/(edit|registrations|staff|analytics))?\/?$/.exec(
      url.pathname,
    );
  if (!match) return null;
  try {
    const id = decodeURIComponent(match[1]);
    if (match[2] === "registrations")
      return { kind: "registrations", id, page };
    if (match[2] === "staff") return { kind: "staff", id };
    if (match[2] === "analytics") return { kind: "analytics", id };
    return { kind: match[2] === "edit" ? "edit" : "detail", id };
  } catch {
    return null;
  }
}
