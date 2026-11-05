CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `checkin_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`registration_id` text,
	`scanned_hash` text NOT NULL,
	`staff_id` text NOT NULL,
	`scan_result` text NOT NULL,
	`scanned_at` integer NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`registration_id`) REFERENCES `registrations`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`staff_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "check_scan_result" CHECK("checkin_logs"."scan_result" IN ('success', 'already_used', 'invalid_token', 'event_mismatch'))
);
--> statement-breakpoint
CREATE INDEX `idx_checkin_logs_event_time` ON `checkin_logs` (`event_id`,`scanned_at`);--> statement-breakpoint
CREATE TABLE `events` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`slug` text NOT NULL,
	`description` text,
	`location` text NOT NULL,
	`start_time` integer NOT NULL,
	`end_time` integer NOT NULL,
	`max_capacity` integer NOT NULL,
	`current_registrations` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_by` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "check_capacity_limit" CHECK("events"."current_registrations" <= "events"."max_capacity"),
	CONSTRAINT "check_max_capacity_positive" CHECK("events"."max_capacity" >= 1),
	CONSTRAINT "check_current_registrations_non_negative" CHECK("events"."current_registrations" >= 0),
	CONSTRAINT "check_event_times" CHECK("events"."end_time" > "events"."start_time"),
	CONSTRAINT "check_event_status" CHECK("events"."status" IN ('draft', 'published', 'completed', 'cancelled'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `events_slug_unique` ON `events` (`slug`);--> statement-breakpoint
CREATE INDEX `idx_events_status_start_time` ON `events` (`status`,`start_time`);--> statement-breakpoint
CREATE TABLE `registrations` (
	`id` text PRIMARY KEY NOT NULL,
	`event_id` text NOT NULL,
	`attendee_name` text NOT NULL,
	`attendee_email` text NOT NULL,
	`attendee_phone` text,
	`ticket_code` text NOT NULL,
	`qr_token_hash` text NOT NULL,
	`status` text DEFAULT 'confirmed' NOT NULL,
	`checked_in_at` integer,
	`checked_in_by` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`checked_in_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "check_registration_status" CHECK("registrations"."status" IN ('confirmed', 'checked_in', 'cancelled')),
	CONSTRAINT "check_checkin_consistency" CHECK(("registrations"."status" = 'checked_in' AND "registrations"."checked_in_at" IS NOT NULL) OR ("registrations"."status" != 'checked_in' AND "registrations"."checked_in_at" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `registrations_ticket_code_unique` ON `registrations` (`ticket_code`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_registrations_qr_token_hash` ON `registrations` (`qr_token_hash`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_registrations_active_email` ON `registrations` (`event_id`,`attendee_email`) WHERE status != 'cancelled';--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token` text NOT NULL,
	`expires_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_sessions_token` ON `sessions` (`token`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`role` text DEFAULT 'staff' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "check_user_role" CHECK("users"."role" IN ('admin', 'staff'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE TABLE `verifications` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
