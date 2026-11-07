import { z } from "zod";
import { parseAdminEventRoute } from "./events/navigation";

export type AdminRoute =
  | "login"
  | "dashboard"
  | "events"
  | "analytics"
  | "staff";
export function parseAdminRoute(url: URL): AdminRoute | null {
  if (/^\/login\/?$/.test(url.pathname)) return "login";
  if (/^\/admin\/login\/?$/.test(url.pathname)) return "login";
  if (/^\/admin\/?$/.test(url.pathname)) return "dashboard";
  if (/^\/admin\/analytics\/?$/.test(url.pathname)) return "analytics";
  if (/^\/admin\/staff\/?$/.test(url.pathname)) return "staff";
  if (parseAdminEventRoute(url)) return "events";
  return null;
}

const userSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  email: z.string().email(),
  role: z.enum(["admin", "staff"]),
});
const sessionSchema = z.object({
  user: userSchema,
  session: z.object({
    expiresAt: z.union([z.date(), z.iso.datetime({ offset: true })]),
  }),
});
export type AdminUser = z.infer<typeof userSchema>;
export type VerifiedAdmin = { user: AdminUser; expiresAt: number };
export type SessionQuery = {
  data: unknown;
  error: unknown;
  isPending: boolean;
  isRefetching: boolean;
};
type Access =
  | { kind: "loading" | "anonymous" | "error" }
  | {
      kind: "admin" | "revalidating" | "interrupted" | "forbidden";
      user: AdminUser;
    };

function retryableSessionError(error: unknown) {
  const status = z.object({ status: z.number() }).safeParse(error);
  if (status.success) {
    const value = status.data.status;
    return (
      value === 0 ||
      value === 408 ||
      value === 429 ||
      (value >= 500 && value <= 599)
    );
  }
  return (
    error instanceof TypeError ||
    (error instanceof DOMException &&
      (error.name === "TimeoutError" || error.name === "AbortError"))
  );
}

export function sessionExpiresAt(data: unknown): number | null {
  const parsed = sessionSchema.safeParse(data);
  return parsed.success
    ? new Date(parsed.data.session.expiresAt).getTime()
    : null;
}

export function getAdminAccess(
  query: SessionQuery,
  now = Date.now(),
  verified: VerifiedAdmin | null = null,
): Access {
  const checking = query.isPending || query.isRefetching;
  const parsed = sessionSchema.safeParse(query.data);
  const retained =
    verified &&
    parsed.success &&
    parsed.data.user.role === "admin" &&
    parsed.data.user.id === verified.user.id &&
    verified.expiresAt > now &&
    new Date(parsed.data.session.expiresAt).getTime() > now;
  if (query.error) {
    if (retained && retryableSessionError(query.error))
      return { kind: "interrupted", user: verified.user };
    const status = z.object({ status: z.number() }).safeParse(query.error);
    if (
      (status.success && status.data.status === 401) ||
      (parsed.success &&
        new Date(parsed.data.session.expiresAt).getTime() <= now)
    )
      return { kind: "anonymous" };
    return { kind: "error" };
  }
  if (query.data === null) return { kind: checking ? "loading" : "anonymous" };
  if (!parsed.success) return { kind: checking ? "loading" : "error" };
  if (new Date(parsed.data.session.expiresAt).getTime() <= now)
    return { kind: "anonymous" };
  if (checking && parsed.data.user.role === "admin")
    return retained
      ? { kind: "revalidating", user: verified.user }
      : { kind: "loading" };
  return {
    kind: parsed.data.user.role !== "admin" ? "forbidden" : "admin",
    user: parsed.data.user,
  };
}
