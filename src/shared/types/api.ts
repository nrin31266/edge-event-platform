export const API_ERROR_CODES = [
  "INVALID_JSON",
  "VALIDATION_ERROR",
  "BAD_REQUEST",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "INTERNAL_ERROR",
  "EVENT_FULL",
  "REGISTRATION_EXISTS",
  "TICKET_INVALID",
  "TICKET_ALREADY_USED",
  "TICKET_EVENT_MISMATCH",
  "TICKET_CANCELLED",
  "EVENT_NOT_OPEN",
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: { path: string; message: string }[];
  };
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// POST /api/events/:id/register returns this one-time issuance payload.
export interface RegistrationData {
  registrationId: string;
  ticketCode: string;
  rawToken: string;
  claimUrl: string;
  attendeeName: string;
  attendeeEmail: string;
  eventTitle: string;
  startTime: number;
}

// GET /api/tickets/:ticketCode?token=... returns this ticket view.
export interface TicketClaimData {
  id: string;
  ticketCode: string;
  attendeeName: string;
  attendeeEmail: string;
  status: "confirmed" | "checked_in" | "cancelled";
  checkedInAt: number | null;
  createdAt: number;
  event: {
    id: string;
    title: string;
    slug: string;
    location: string;
    startTime: number;
    endTime: number;
    status: "draft" | "published" | "completed" | "cancelled";
    deletedAt?: number | null;
  };
  qrToken: string;
}

// ==========================================
// Types phục vụ Analytics Dashboard (Member 4 & Recharts)
// ==========================================
export interface AnalyticsSummary {
  totalCapacity: number;
  totalRegistrations: number;
  totalCheckedIn: number;
  totalFailedScans: number;
  attendanceRate: number; // Tỷ lệ % tham gia thực tế (checkedIn / registrations)
  occupancyRate: number; // Tỷ lệ % lấp đầy sức chứa (registrations / capacity)
}

export interface TimeSeriesVelocity {
  timeSlot: number;
  formattedTime: string; // HH:mm
  count: number;
}

export interface ScanResultBreakdown {
  result:
    | "success"
    | "already_used"
    | "invalid_token"
    | "event_mismatch"
    | string;
  count: number;
}

export interface EventAnalyticsData {
  event: {
    id: string;
    title: string;
    slug: string;
    status: string;
  };
  summary: AnalyticsSummary;
  timeSeries: TimeSeriesVelocity[];
  scanResults: ScanResultBreakdown[];
}
