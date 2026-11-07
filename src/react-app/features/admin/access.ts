import { z } from "zod";
import { parseAdminEventRoute } from "./events/navigation";

export type AdminRoute = "login" | "dashboard" | "events" | "analytics";
export function parseAdminRoute(url: URL): AdminRoute | null {
  if (/^\/admin\/login\/?$/.test(url.pathname)) return "login";
  if (/^\/admin\/?$/.test(url.pathname)) return "dashboard";
  if (/^\/admin\/analytics\/?$/.test(url.pathname)) return "analytics";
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
type Access =
  | { kind: "loading" | "anonymous" | "error" }
  | { kind: "admin" | "forbidden"; user: AdminUser };

export function sessionExpiresAt(data: unknown): number | null {
  const parsed = sessionSchema.safeParse(data);
  return parsed.success
    ? new Date(parsed.data.session.expiresAt).getTime()
    : null;
}

export function getAdminAccess(
  query: {
    data: unknown;
    error: unknown;
    isPending: boolean;
    isRefetching: boolean;
  },
  now = Date.now(),
): Access {
  if (query.isPending || query.isRefetching) return { kind: "loading" };
  if (query.error) return { kind: "error" };
  if (query.data === null) return { kind: "anonymous" };
  const parsed = sessionSchema.safeParse(query.data);
  if (!parsed.success) return { kind: "error" };
  if (new Date(parsed.data.session.expiresAt).getTime() <= now)
    return { kind: "anonymous" };
  return {
    kind: parsed.data.user.role === "admin" ? "admin" : "forbidden",
    user: parsed.data.user,
  };
}
