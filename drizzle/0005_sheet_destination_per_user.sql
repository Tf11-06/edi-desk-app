-- Destinations become per person (drive.file only reaches a person's own spreadsheets).
-- No destinations exist yet outside development, so the table is recreated.
DROP TABLE "sheet_destination";--> statement-breakpoint
CREATE TABLE "sheet_destination" (
	"organization_id" text NOT NULL,
	"user_id" text NOT NULL,
	"spreadsheet_id" text NOT NULL,
	"spreadsheet_url" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sheet_destination_organization_id_user_id_pk" PRIMARY KEY("organization_id","user_id")
);--> statement-breakpoint
ALTER TABLE "sheet_destination" ADD CONSTRAINT "sheet_destination_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sheet_destination" ADD CONSTRAINT "sheet_destination_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
