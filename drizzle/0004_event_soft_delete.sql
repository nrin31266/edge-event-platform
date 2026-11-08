ALTER TABLE `events` ADD `deleted_at` integer;--> statement-breakpoint
CREATE INDEX `idx_events_deleted_status_start` ON `events` (`deleted_at`,`status`,`start_time`);