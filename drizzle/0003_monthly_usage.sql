CREATE TABLE "monthly_usage" (
	"organization_id" text NOT NULL,
	"month" text NOT NULL,
	"documents" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "monthly_usage_organization_id_month_pk" PRIMARY KEY("organization_id","month")
);
--> statement-breakpoint
ALTER TABLE "monthly_usage" ADD CONSTRAINT "monthly_usage_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;