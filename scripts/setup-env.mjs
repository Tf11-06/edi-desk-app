// Runs before `pnpm dev`: on the first run, writes .env.local from .env.example
// with a fresh random BETTER_AUTH_SECRET, so a fresh clone starts with no manual steps.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (!existsSync(".env.local")) {
  const example = readFileSync(".env.example", "utf8");
  const secret = randomBytes(32).toString("hex");
  writeFileSync(".env.local", example.replace(/^BETTER_AUTH_SECRET=.*$/m, `BETTER_AUTH_SECRET=${secret}`));
  console.log("Created .env.local with a new BETTER_AUTH_SECRET. Edit it to turn on Google Sheets or invite-only mode.");
}
