import { db } from "@/db";
import { createAccessService } from "@/lib/access/access";

/** Sign-up is open unless INVITE_ONLY=true. */
export const INVITE_ONLY = process.env.INVITE_ONLY === "true";

/**
 * Emails in ADMIN_EMAILS (comma-separated) see /app/admin in invite-only mode.
 * They still sign up with an invite (`pnpm invite`).
 */
export const access = createAccessService(db, (process.env.ADMIN_EMAILS ?? "").split(","), { inviteOnly: INVITE_ONLY });

export const INVITE_COOKIE = "invite_token";
export const NOT_INVITED = "Early access is by invitation. Join the waitlist and we'll be in touch.";

export function inviteUrl(token: string) {
  return `${process.env.BETTER_AUTH_URL ?? "http://localhost:3417"}/invite/${token}`;
}
