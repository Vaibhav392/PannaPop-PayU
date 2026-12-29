CREATE TABLE `limits` (
	`bucket` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL,
	`hits` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`owner` text NOT NULL,
	`products` text NOT NULL,
	`total` integer NOT NULL,
	`email` text NOT NULL,
	`fingerprint` text NOT NULL,
	`request_key` text NOT NULL,
	`created` integer NOT NULL,
	`state` text NOT NULL,
	`cf` text,
	`paid` integer,
	`mail` text,
	`sent_at` integer,
	`attempt` text
);
--> statement-breakpoint
CREATE TABLE `support` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`message` text NOT NULL,
	`created` integer NOT NULL
);
