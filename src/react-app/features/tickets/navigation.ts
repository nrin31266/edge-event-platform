export type TicketRoute = { ticketCode: string; token: string };
export function parseTicketRoute(url: URL): TicketRoute | null {
  const match = /^\/ticket\/([^/]+)\/?$/.exec(url.pathname);
  if (!match) return null;
  try {
    return {
      ticketCode: decodeURIComponent(match[1]),
      token: url.searchParams.get("token") ?? "",
    };
  } catch {
    return null;
  }
}

// APP_URL can point at localhost while the browser uses LAN or another Vite port.
// Keep frontend-issued links on this app; preserve the ticket code and token only.
export function localTicketLink(
  claimUrl: string,
  currentOrigin: string,
): string {
  try {
    const source = new URL(claimUrl);
    const origin = new URL(currentOrigin);
    const route = parseTicketRoute(source);
    if (
      !route?.token ||
      ![source, origin].every(
        (url) =>
          ["http:", "https:"].includes(url.protocol) &&
          !url.username &&
          !url.password,
      )
    )
      throw new Error();
    const result = new URL(
      `/ticket/${encodeURIComponent(route.ticketCode)}`,
      origin.origin,
    );
    result.searchParams.set("token", route.token);
    return result.href;
  } catch {
    throw new Error("Link vé không hợp lệ.");
  }
}
