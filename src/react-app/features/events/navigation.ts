export type EventRoute =
  | { kind: "list"; page: number }
  | { kind: "detail"; slug: string; page: number }
  | { kind: "registration"; slug: string; page: number }
  | { kind: "not-found" };

// Navigation uses document links. The existing SPA fallback serves direct URLs;
// the browser owns reload, history, new tabs, and scroll restoration.
export function parseEventRoute(url: URL): EventRoute {
  const rawPage = url.searchParams.get("page") ?? "1";
  const value = Number(rawPage);
  const page =
    /^\d+$/.test(rawPage) && Number.isSafeInteger(value * 10) && value > 0
      ? value
      : 1;
  if (url.pathname === "/" || /^\/events\/?$/.test(url.pathname)) {
    return { kind: "list", page };
  }
  const match = /^\/events\/([^/]+)(\/register)?\/?$/.exec(url.pathname);
  if (match) {
    try {
      return {
        kind: match[2] ? "registration" : "detail",
        slug: decodeURIComponent(match[1]),
        page,
      };
    } catch {
      return { kind: "not-found" };
    }
  }
  return { kind: "not-found" };
}
