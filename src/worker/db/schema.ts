import { sql, relations } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
  check,
} from "drizzle-orm/sqlite-core";

// ==========================================
// 1. users (Admin & Staff accounts)
// ==========================================
export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: integer("email_verified", { mode: "boolean" })
      .notNull()
      .default(false),
    image: text("image"),
    role: text("role", { enum: ["admin", "staff"] })
      .notNull()
      .default("staff"),
    banned: integer("banned", { mode: "boolean" }).default(false),
    banReason: text("ban_reason"),
    banExpires: integer("ban_expires", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    check("check_user_role", sql`${table.role} IN ('admin', 'staff')`),
  ],
);

// ==========================================
// 2. sessions (Better Auth internal sessions)
// ==========================================
export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    impersonatedBy: text("impersonated_by"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [uniqueIndex("idx_sessions_token").on(table.token)],
);

// ==========================================
// 3. accounts (Better Auth credentials)
// ==========================================
export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  password: text("password"),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at"),
  refreshTokenExpiresAt: integer("refresh_token_expires_at"),
  scope: text("scope"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

// ==========================================
// 4. verifications (Better Auth tokens)
// ==========================================
export const verifications = sqliteTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

// ==========================================
// 5. events (Sự kiện)
// ==========================================
export const events = sqliteTable(
  "events",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description"),
    imageUrl: text("image_url"),
    deletedAt: integer("deleted_at"),
    location: text("location").notNull(),
    startTime: integer("start_time").notNull(),
    endTime: integer("end_time").notNull(),
    maxCapacity: integer("max_capacity").notNull(),
    currentRegistrations: integer("current_registrations").notNull().default(0),
    status: text("status", {
      enum: ["draft", "published", "completed", "cancelled"],
    })
      .notNull()
      .default("draft"),
    createdBy: text("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    index("idx_events_status_start_time").on(table.status, table.startTime),
    index("idx_events_deleted_status_start").on(
      table.deletedAt,
      table.status,
      table.startTime,
    ),
    check(
      "check_capacity_limit",
      sql`${table.currentRegistrations} <= ${table.maxCapacity}`,
    ),
    check("check_max_capacity_positive", sql`${table.maxCapacity} >= 1`),
    check(
      "check_current_registrations_non_negative",
      sql`${table.currentRegistrations} >= 0`,
    ),
    check("check_event_times", sql`${table.endTime} > ${table.startTime}`),
    check(
      "check_event_status",
      sql`${table.status} IN ('draft', 'published', 'completed', 'cancelled')`,
    ),
  ],
);

// ==========================================
// 6. registrations (Đăng ký & Vé)
// ==========================================
export const eventStaff = sqliteTable(
  "event_staff",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    staffId: text("staff_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignedBy: text("assigned_by").references(() => users.id, {
      onDelete: "set null",
    }),
    assignedAt: integer("assigned_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_event_staff_pair").on(table.eventId, table.staffId),
    index("idx_event_staff_staff_event").on(table.staffId, table.eventId),
  ],
);

export const registrations = sqliteTable(
  "registrations",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    attendeeName: text("attendee_name").notNull(),
    attendeeEmail: text("attendee_email").notNull(),
    attendeePhone: text("attendee_phone"),
    ticketCode: text("ticket_code").notNull().unique(),
    qrTokenHash: text("qr_token_hash").notNull(),
    status: text("status", { enum: ["confirmed", "checked_in", "cancelled"] })
      .notNull()
      .default("confirmed"),
    checkedInAt: integer("checked_in_at"),
    checkedInBy: text("checked_in_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_registrations_qr_token_hash").on(table.qrTokenHash),
    uniqueIndex("idx_registrations_active_email")
      .on(table.eventId, table.attendeeEmail)
      .where(sql`status != 'cancelled'`),
    check(
      "check_registration_status",
      sql`${table.status} IN ('confirmed', 'checked_in', 'cancelled')`,
    ),
    check(
      "check_checkin_consistency",
      sql`(${table.status} = 'checked_in' AND ${table.checkedInAt} IS NOT NULL) OR (${table.status} != 'checked_in' AND ${table.checkedInAt} IS NULL)`,
    ),
  ],
);

// ==========================================
// 7. checkin_logs (Nhật ký check-in)
// ==========================================
export const checkinLogs = sqliteTable(
  "checkin_logs",
  {
    id: text("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "restrict" }),
    registrationId: text("registration_id").references(() => registrations.id, {
      onDelete: "set null",
    }),
    scannedHash: text("scanned_hash").notNull(),
    staffId: text("staff_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    scanResult: text("scan_result", {
      enum: ["success", "already_used", "invalid_token", "event_mismatch"],
    }).notNull(),
    scannedAt: integer("scanned_at").notNull(),
  },
  (table) => [
    index("idx_checkin_logs_event_time").on(table.eventId, table.scannedAt),
    check(
      "check_scan_result",
      sql`${table.scanResult} IN ('success', 'already_used', 'invalid_token', 'event_mismatch')`,
    ),
  ],
);

// ==========================================
// Relations
// ==========================================
export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
  createdEvents: many(events),
  checkedInRegistrations: many(registrations),
  staffLogs: many(checkinLogs),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, {
    fields: [accounts.userId],
    references: [users.id],
  }),
}));

export const eventsRelations = relations(events, ({ one, many }) => ({
  creator: one(users, {
    fields: [events.createdBy],
    references: [users.id],
  }),
  registrations: many(registrations),
  checkinLogs: many(checkinLogs),
}));

export const registrationsRelations = relations(
  registrations,
  ({ one, many }) => ({
    event: one(events, {
      fields: [registrations.eventId],
      references: [events.id],
    }),
    checkedInByUser: one(users, {
      fields: [registrations.checkedInBy],
      references: [users.id],
    }),
    logs: many(checkinLogs),
  }),
);

export const checkinLogsRelations = relations(checkinLogs, ({ one }) => ({
  event: one(events, {
    fields: [checkinLogs.eventId],
    references: [events.id],
  }),
  registration: one(registrations, {
    fields: [checkinLogs.registrationId],
    references: [registrations.id],
  }),
  staff: one(users, {
    fields: [checkinLogs.staffId],
    references: [users.id],
  }),
}));
