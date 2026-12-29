// Prints an invitation link for an email, straight from the database.
// This is how the owner's own first account is created:
//
//   pnpm invite you@company.com
//
// Locally it talks to the embedded Postgres that `pnpm dev` runs (start that first).
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { createAccessService } from "../src/lib/access/access";

const email = process.argv[2];
if (!email || !email.includes("@")) {
  console.error("Usage: pnpm invite <email>");
  process.exit(1);
}

const local = !process.env.BETTER_AUTH_URL || /localhost|127\.0\.0\.1/.test(process.env.BETTER_AUTH_URL);
if (!process.env.DATABASE_URL && !local) {
  console.error("Set DATABASE_URL to the production database (BETTER_AUTH_URL isn't local).");
  process.exit(1);
}
// Locally, the embedded database that `pnpm dev` runs.
const url = process.env.DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:54329/postgres";
const client = postgres(url, { prepare: false, max: 1 });
const access = createAccessService(drizzle(client, { schema }), []);

const { token, email: address } = await access.invite(email, "invite script");
const base = process.env.BETTER_AUTH_URL ?? "http://localhost:3417";
console.log(`Invitation for ${address}:\n${base}/invite/${token}`);
await client.end();
