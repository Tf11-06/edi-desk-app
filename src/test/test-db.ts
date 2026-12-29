import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import * as schema from "@/db/schema";

/** A fresh in-memory Postgres with the app's migrations applied. */
export async function testDb() {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: path.resolve(__dirname, "../../drizzle") });
  return db;
}

export async function seedWorkspace(db: Awaited<ReturnType<typeof testDb>>, plan: "free" | "pro" | "business" = "free") {
  const orgId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  await db.insert(schema.user).values({ id: userId, name: "Test", email: `${userId}@example.com` });
  await db.insert(schema.organization).values({ id: orgId, name: "Acme", slug: orgId, createdAt: new Date() });
  await db.insert(schema.member).values({ id: crypto.randomUUID(), organizationId: orgId, userId, role: "owner", createdAt: new Date() });
  await db.insert(schema.subscription).values({ organizationId: orgId, plan });
  return { orgId, userId };
}
