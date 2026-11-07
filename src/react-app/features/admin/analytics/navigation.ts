export function analyticsHref(eventId = "", page = 1): string {
  const query = new URLSearchParams();
  if (eventId) query.set("eventId", eventId);
  if (page > 1) query.set("page", String(page));
  return `/admin/analytics${query.size ? `?${query}` : ""}`;
}
export function parseAnalyticsQuery(url: URL) {
  const page = Number(url.searchParams.get("page") || "1");
  return {
    eventId: url.searchParams.get("eventId") || "",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}
