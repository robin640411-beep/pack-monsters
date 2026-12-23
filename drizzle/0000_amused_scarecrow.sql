CREATE TABLE `arena` (
	`patch` text NOT NULL,
	`day` integer NOT NULL,
	`slot` integer NOT NULL,
	`source` text NOT NULL,
	`player` text NOT NULL,
	`run` text NOT NULL,
	`saved` integer NOT NULL,
	`snapshot` text NOT NULL,
	PRIMARY KEY(`patch`, `day`, `slot`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `one_per_run_day` ON `arena` (`patch`,`player`,`run`,`day`);