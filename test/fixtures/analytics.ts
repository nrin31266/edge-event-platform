import type { EventAnalyticsData } from "../../src/shared/types/api";

// Contract fixture only: never imported by production code.
export const analyticsFixture: EventAnalyticsData = {
  event: {
    id: "evt_analytics",
    title: "Cloud Attendance",
    slug: "cloud-attendance",
    status: "published",
  },
  summary: {
    totalCapacity: 10,
    totalRegistrations: 3,
    totalCheckedIn: 2,
    totalFailedScans: 3,
    attendanceRate: 66.7,
    occupancyRate: 30,
  },
  timeSeries: [
    {
      timeSlot: Date.UTC(2026, 10, 20, 1, 15),
      formattedTime: "08:15",
      count: 2,
    },
  ],
  scanResults: [
    { result: "success", count: 2 },
    { result: "already_used", count: 1 },
    { result: "invalid_token", count: 1 },
    { result: "event_mismatch", count: 1 },
  ],
};
export const emptyAnalyticsFixture: EventAnalyticsData = {
  event: analyticsFixture.event,
  summary: {
    totalCapacity: 10,
    totalRegistrations: 0,
    totalCheckedIn: 0,
    totalFailedScans: 0,
    attendanceRate: 0,
    occupancyRate: 0,
  },
  timeSeries: [],
  scanResults: [],
};
