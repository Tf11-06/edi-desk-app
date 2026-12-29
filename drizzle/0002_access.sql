CREATE TABLE "invite" (
	"token" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"invited_by" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"accepted_at" timestamp,
	CONSTRAINT "invite_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "waitlist_entry" (
	"email" text PRIMARY KEY NOT NULL,
	"company" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
