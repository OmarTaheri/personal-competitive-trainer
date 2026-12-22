CREATE TABLE `recalls` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`problem_id` integer NOT NULL,
	`at` integer NOT NULL,
	`grade` text NOT NULL,
	`key_idea` text,
	`sec` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `recalls_problem` ON `recalls` (`problem_id`);--> statement-breakpoint
CREATE INDEX `recalls_at` ON `recalls` (`at`);--> statement-breakpoint
ALTER TABLE `attempts` ADD `complexity` text;--> statement-breakpoint
ALTER TABLE `attempts` ADD `code` text;--> statement-breakpoint
ALTER TABLE `attempts` ADD `pattern_guess` text;--> statement-breakpoint
ALTER TABLE `attempts` ADD `pattern_right` integer;--> statement-breakpoint
ALTER TABLE `reviews` ADD `mode` text DEFAULT 'solve' NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `neetcode_only` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `leetcode_premium` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `mix_every` integer DEFAULT 4 NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `card_cap` integer DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE `settings` ADD `upsolve_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Problems you already know move to quick recall cards; recent failures keep their full re-solve.
UPDATE `reviews` SET `mode` = 'card' WHERE `gap_days` > 1 AND `gap_days` < 27;
