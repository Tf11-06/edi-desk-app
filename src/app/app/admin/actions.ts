"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AlreadyJoinedError } from "@/lib/access/access";
import { access, INVITE_ONLY, inviteUrl } from "@/lib/server/access";
import { getSession } from "@/lib/server/session";

export type InviteResult = { ok: true; email: string; url: string } | { ok: false; error: string };

export async function inviteAction(email: string): Promise<InviteResult> {
  const session = await getSession();
  if (!INVITE_ONLY || !session || !access.isAdmin(session.user.email)) return { ok: false, error: "Only the owner can send invitations." };
  const parsed = z.string().trim().email().safeParse(email);
  if (!parsed.success) return { ok: false, error: "That doesn't look like an email address." };
  try {
    const { token, email: address } = await access.invite(parsed.data, session.user.email);
    revalidatePath("/app/admin");
    return { ok: true, email: address, url: inviteUrl(token) };
  } catch (err) {
    if (err instanceof AlreadyJoinedError) return { ok: false, error: err.message };
    throw err;
  }
}
