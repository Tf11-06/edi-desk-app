"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { InviteUnavailableError } from "@/lib/access/access";
import { access, inviteUrl } from "@/lib/server/access";
import { getActor, getSession } from "@/lib/server/session";

export type TeammateInvite = { ok: true; email: string; url: string } | { ok: false; error: string };

/** Owners and admins invite teammates into their own workspace. */
export async function inviteTeammate(email: string): Promise<TeammateInvite> {
  const actor = await getActor();
  const session = await getSession();
  if (!actor || !session) return { ok: false, error: "Sign in first." };
  const [me] = await db
    .select({ role: schema.member.role })
    .from(schema.member)
    .where(and(eq(schema.member.organizationId, actor.orgId), eq(schema.member.userId, actor.userId)));
  if (me?.role !== "owner" && me?.role !== "admin") return { ok: false, error: "Only the workspace owner can invite teammates." };

  const parsed = z.string().trim().email().safeParse(email);
  if (!parsed.success) return { ok: false, error: "That doesn't look like an email address." };
  try {
    const { token, email: address } = await access.invite(parsed.data, session.user.email, actor.orgId);
    revalidatePath("/app/settings");
    return { ok: true, email: address, url: inviteUrl(token) };
  } catch (err) {
    if (err instanceof InviteUnavailableError) return { ok: false, error: err.message };
    throw err;
  }
}
