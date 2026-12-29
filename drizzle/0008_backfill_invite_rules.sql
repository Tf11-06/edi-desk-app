-- Fill in the 0007 columns for invites made before them.
UPDATE "invite" SET "teammate" = true WHERE "organization_id" IS NOT NULL;--> statement-breakpoint
UPDATE "invite" SET "workspace_created_at" = now()
WHERE "workspace_created_at" IS NULL
  AND "email" IN (SELECT u."email" FROM "user" u JOIN "member" m ON m."user_id" = u."id" WHERE m."role" = 'owner');
