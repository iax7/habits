CREATE TABLE `checks` (
	`habit_id` integer NOT NULL,
	`day` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`habit_id`, `day`),
	FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `checks_day_idx` ON `checks` (`day`);--> statement-breakpoint
CREATE TABLE `habits` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`quota` integer DEFAULT 7 NOT NULL,
	`color` text,
	`created_at` integer NOT NULL,
	`archived_at` integer
);
