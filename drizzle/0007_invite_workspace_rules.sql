ALTER TABLE "invite" DROP CONSTRAINT "invite_organization_id_organization_id_fk";
--> statement-breakpoint
ALTER TABLE "invite" ADD COLUMN "teammate" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "invite" ADD COLUMN "workspace_created_at" timestamp;--> statement-breakpoint
ALTER TABLE "invite" ADD CONSTRAINT "invite_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;