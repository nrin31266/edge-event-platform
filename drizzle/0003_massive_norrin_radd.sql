CREATE TABLE `event_staff` (
	`event_id` text NOT NULL,
	`staff_id` text NOT NULL,
	`assigned_by` text,
	`assigned_at` integer NOT NULL,
	FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`staff_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`assigned_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_event_staff_pair` ON `event_staff` (`event_id`,`staff_id`);--> statement-breakpoint
CREATE INDEX `idx_event_staff_staff_event` ON `event_staff` (`staff_id`,`event_id`);--> statement-breakpoint
ALTER TABLE `events` ADD `image_url` text;