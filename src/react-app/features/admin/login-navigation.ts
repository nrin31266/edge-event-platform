import { parseAdminRoute } from "./access";

export function loginHref(next: string) {
  return `/login?${new URLSearchParams({ next })}`;
}

export function roleDestination(role: "admin" | "staff", next: string | null) {
  const fallback = role === "admin" ? "/admin" : "/staff";
  if (!next?.startsWith("/") || next.startsWith("//") || next.includes("\\"))
    return fallback;
  const url = new URL(next, "https://internal.invalid");
  const adminRoute = parseAdminRoute(url);
  const staffRoute =
    /^\/staff(?:\/events)?\/?$/.test(url.pathname) ||
    /^\/staff\/events\/[a-zA-Z0-9_-]+\/check-in\/?$/.test(url.pathname);
  if (staffRoute || (role === "admin" && adminRoute && adminRoute !== "login"))
    return url.pathname + url.search;
  return fallback;
}
