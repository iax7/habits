CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`email` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `users` (`name`, `email`, `created_at`)
SELECT 'Yo', NULL, CAST(strftime('%s', 'now') AS integer) * 1000
WHERE EXISTS (SELECT 1 FROM `habits`);
--> statement-breakpoint
CREATE TABLE `habits_new` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer NOT NULL,
	`name` text NOT NULL,
	`quota` integer DEFAULT 7 NOT NULL,
	`color` text,
	`created_at` integer NOT NULL,
	`archived_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `habits_new` (`id`, `user_id`, `name`, `quota`, `color`, `created_at`, `archived_at`)
SELECT `id`, (SELECT `id` FROM `users` LIMIT 1), `name`, `quota`, `color`, `created_at`, `archived_at`
FROM `habits`;
--> statement-breakpoint
CREATE TABLE `checks_backup` AS SELECT `habit_id`, `day`, `created_at` FROM `checks`;
--> statement-breakpoint
DROP TABLE `habits`;
--> statement-breakpoint
ALTER TABLE `habits_new` RENAME TO `habits`;
--> statement-breakpoint
INSERT INTO `checks` (`habit_id`, `day`, `created_at`)
SELECT `habit_id`, `day`, `created_at` FROM `checks_backup`;
--> statement-breakpoint
DROP TABLE `checks_backup`;
--> statement-breakpoint
CREATE INDEX `habits_user_id_idx` ON `habits` (`user_id`);
