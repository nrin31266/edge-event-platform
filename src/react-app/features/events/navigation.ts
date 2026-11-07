export type EventRoute =
  | { kind: "list"; page: number }
  | { kind: "detail"; slug: string; page: number }
  | { kind: "registration"; slug: string; page: number }
  | { kind: "not-found" };

export function eventContextSearch(page: number, search: string) {
  const source = new URLSearchParams(search);
  const params = new URLSearchParams({ page: String(page) });
  for (const key of ["q", "time", "view"]) {
    const value = source.get(key);
    if (value) params.set(key, value);
  }
  return `?${params}`;
}

// React Router handles navigation; direct URLs still use the Worker SPA fallback.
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
