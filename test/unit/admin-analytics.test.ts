import { expect, it } from "vitest";
import { createAdminEventsApi } from "../../src/react-app/features/admin/events/api";
import { parseAdminRoute } from "../../src/react-app/features/admin/access";
import { analyticsSchema } from "../../src/react-app/features/admin/analytics/schema";
import {
  analyticsHref,
  parseAnalyticsQuery,
} from "../../src/react-app/features/admin/analytics/navigation";
import {
  formatCount,
  formatPercent,
  formatAnalyticsSlot,
  scanResultLabel,
} from "../../src/react-app/features/admin/analytics/format";
import { analyticsFixture, emptyAnalyticsFixture } from "../fixtures/analytics";

it("uses the real Admin endpoint with cookie auth and validates the direct DTO", async () => {
  const api = createAdminEventsApi(async (path, init) => {
    expect(path).toBe("/api/admin/events/evt%2Fanalytics/analytics");
    expect(init && "credentials" in init && init.credentials).toBe("include");
    expect(init?.cache).toBe("no-store");
    return Response.json(analyticsFixture);
  });
  expect(await api.analytics("evt/analytics")).toEqual(analyticsFixture);
});
it("accepts zeros, empty series and unfamiliar scan codes without inventing rows", () => {
  expect(analyticsSchema.parse(emptyAnalyticsFixture)).toEqual(
    emptyAnalyticsFixture,
  );
  expect(
    analyticsSchema.parse({
      ...analyticsFixture,
      scanResults: [{ result: "new_code", count: 1 }],
    }).scanResults,
  ).toEqual([{ result: "new_code", count: 1 }]);
  expect(scanResultLabel("new_code")).toContain("new_code");
});
it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, undefined])(
  "rejects malformed required metrics: %s",
  (value) => {
    expect(
      analyticsSchema.safeParse({
        ...analyticsFixture,
        summary: { ...analyticsFixture.summary, attendanceRate: value },
      }).success,
    ).toBe(false);
  },
);
it("rejects missing required arrays and invalid timestamps", () => {
  expect(
    analyticsSchema.safeParse({ ...analyticsFixture, timeSeries: undefined })
      .success,
  ).toBe(false);
  expect(
    analyticsSchema.safeParse({
      ...analyticsFixture,
      timeSeries: [{ timeSlot: 1e20, formattedTime: "00:00", count: 1 }],
    }).success,
  ).toBe(false);
});
it("formats backend percentage values directly and uses Vietnam dates", () => {
  expect(formatPercent(66.7)).toBe("66,7%");
  expect(formatPercent(0)).toBe("0%");
  expect(formatCount(1234)).toBe("1.234");
  expect(formatCount(0)).toBe("0");
  expect(formatPercent(Number.NaN)).toBe("—");
  expect(formatCount(Number.POSITIVE_INFINITY)).toBe("—");
  expect(formatAnalyticsSlot(Date.UTC(2026, 10, 20, 1, 15))).toBe(
    "20/11/2026 · 08:15",
  );
});
it("restores selected event and selector page from URL without capturing public routes", () => {
  const url = new URL(
    analyticsHref("evt/analytics", 2),
    "http://localhost:5173",
  );
  expect(parseAdminRoute(url)).toBe("analytics");
  expect(parseAnalyticsQuery(url)).toEqual({
    eventId: "evt/analytics",
    page: 2,
  });
  expect(
    parseAnalyticsQuery(
      new URL("https://example.test/admin/analytics?page=-1"),
    ),
  ).toEqual({ eventId: "", page: 1 });
  expect(parseAdminRoute(new URL("https://example.test/events"))).toBeNull();
});
it.each([401, 403, 404, 500])(
  "preserves HTTP %s for the existing Admin feedback flow",
  async (status) => {
    const api = createAdminEventsApi(async () =>
      Response.json(
        { error: { code: "FORBIDDEN", message: "server detail" } },
        { status },
      ),
    );
    await expect(api.analytics("evt_analytics")).rejects.toMatchObject({
      status,
    });
  },
);
it("sanitizes network failures and invalid JSON/DTOs", async () => {
  await expect(
    createAdminEventsApi(async () => {
      throw new TypeError("private network detail");
    }).analytics("evt_analytics"),
  ).rejects.toMatchObject({ status: 0 });
  await expect(
    createAdminEventsApi(async () =>
      Response.json({ data: analyticsFixture }),
    ).analytics("evt_analytics"),
  ).rejects.toMatchObject({ status: 502 });
});
