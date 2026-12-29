import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth";
import type { Actor } from "@/lib/workspace/workspace";

/** A fresh Google access token for this person (refreshed by Better Auth), or null if they haven't connected. */
export async function googleAccessToken(userId: string): Promise<string | null> {
  const [google] = await db
    .select({ id: schema.account.id })
    .from(schema.account)
    .where(and(eq(schema.account.userId, userId), eq(schema.account.providerId, "google")));
  if (!google) return null;
  try {
    const { accessToken } = await auth.api.getAccessToken({ body: { accountId: google.id, userId } });
    return accessToken ?? null;
  } catch {
    return null;
  }
}

export function destinationFor(actor: Actor) {
  return and(eq(schema.sheetDestination.organizationId, actor.orgId), eq(schema.sheetDestination.userId, actor.userId));
}

export async function saveDestination(actor: Actor, d: { spreadsheetId: string; spreadsheetUrl: string; spreadsheetTitle?: string | null }) {
  await db
    .insert(schema.sheetDestination)
    .values({ organizationId: actor.orgId, userId: actor.userId, ...d })
    .onConflictDoUpdate({ target: [schema.sheetDestination.organizationId, schema.sheetDestination.userId], set: { ...d, updatedAt: new Date() } });
}

export const NOT_CONNECTED = { error: "Connect Google first.", code: "google-not-connected" } as const;
