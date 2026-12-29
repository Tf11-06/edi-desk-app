import { desc, eq, isNull, and } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";

type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const normalize = (email: string) => email.trim().toLowerCase();

/** A teammate invite can't be issued for this address. Deliberately vague: it mustn't reveal who else invited them. */
export class InviteUnavailableError extends Error {
  constructor() {
    super("That address can't be invited from here. Ask them to get in touch with us.");
  }
}

export class AlreadyJoinedError extends Error {
  constructor(email: string) {
    super(`${email} already has an account.`);
  }
}

/**
 * Who may create an account. Open by default: anyone signs up and gets one
 * workspace. With `inviteOnly`, it becomes invite-only early access with a
 * public waitlist and invitations the owner sends.
 */
export function createAccessService(db: Db, adminEmails: string[], { inviteOnly = true }: { inviteOnly?: boolean } = {}) {
  const admins = new Set(adminEmails.map(normalize).filter(Boolean));

  function isAdmin(email: string) {
    return admins.has(normalize(email));
  }

  async function joinWaitlist(entry: { email: string; company: string; retailers?: string; monthlyVolume?: string; note?: string }) {
    const row = {
      email: normalize(entry.email),
      company: entry.company.trim(),
      retailers: entry.retailers?.trim() || null,
      monthlyVolume: entry.monthlyVolume?.trim() || null,
      note: entry.note?.trim() || null,
    };
    // First entry wins: the form is public, so a second submission must not overwrite someone else's details.
    await db.insert(schema.waitlistEntry).values(row).onConflictDoNothing();
  }

  async function waitlist() {
    const rows = await db
      .select({
        email: schema.waitlistEntry.email,
        company: schema.waitlistEntry.company,
        retailers: schema.waitlistEntry.retailers,
        monthlyVolume: schema.waitlistEntry.monthlyVolume,
        note: schema.waitlistEntry.note,
        createdAt: schema.waitlistEntry.createdAt,
        inviteToken: schema.invite.token,
      })
      .from(schema.waitlistEntry)
      .leftJoin(schema.invite, eq(schema.invite.email, schema.waitlistEntry.email))
      .orderBy(desc(schema.waitlistEntry.createdAt));
    return rows.map(({ inviteToken, ...r }) => ({ ...r, invited: inviteToken !== null }));
  }

  /**
   * Create (or return the existing) invitation for an email. With a workspace,
   * the invitee joins that workspace as a member when they sign up.
   */
  async function invite(email: string, invitedBy: string, organizationId?: string) {
    const address = normalize(email);
    // A workspace owner may only invite teammates, never an owner address.
    if (organizationId && isAdmin(address)) throw new InviteUnavailableError();
    await db.insert(schema.invite).values({ email: address, invitedBy, organizationId, teammate: !!organizationId }).onConflictDoNothing();
    const [row] = await db.select().from(schema.invite).where(eq(schema.invite.email, address));
    if (row.acceptedAt) {
      if (organizationId) throw new InviteUnavailableError();
      throw new AlreadyJoinedError(address);
    }
    // The owner inviting someone directly makes it an owner invite, even if a teammate invite was pending.
    if (!organizationId && (row.teammate || row.organizationId)) {
      await db.update(schema.invite).set({ teammate: false, organizationId: null }).where(eq(schema.invite.email, address));
    }
    // A teammate invite only ever returns a link that same workspace issued, so
    // nobody can take over a pending invite by inviting the same address.
    if (organizationId && row.organizationId !== organizationId) throw new InviteUnavailableError();
    return { email: row.email, token: row.token };
  }

  async function invites() {
    const rows = await db.select().from(schema.invite).orderBy(desc(schema.invite.createdAt));
    return rows.map((r) => ({ email: r.email, token: r.token, createdAt: r.createdAt, accepted: r.acceptedAt !== null }));
  }

  /**
   * Everyone, owner included, needs an unused invite for that exact email.
   * Emails aren't verified, so an owner exception would let anyone claim an
   * owner address before the owner does. The owner's first invite comes from
   * `pnpm invite <email>` on the server.
   */
  async function canSignUp(email: string, token: string | undefined) {
    if (!inviteOnly) return true;
    if (!token) return false;
    const [row] = await db
      .select({ token: schema.invite.token })
      .from(schema.invite)
      .where(and(eq(schema.invite.email, normalize(email)), isNull(schema.invite.acceptedAt)));
    return row?.token === token;
  }

  /**
   * Only someone the owner invited directly (not as a teammate) creates a
   * workspace, and only once, so leaving or deleting a workspace never yields
   * a fresh one with a fresh allowance.
   */
  async function mayCreateWorkspace(email: string) {
    // Open sign-up: the one-workspace-per-person rule is enforced by the caller's membership check.
    if (!inviteOnly) return true;
    const [row] = await db.select().from(schema.invite).where(eq(schema.invite.email, normalize(email)));
    if (!row) return false;
    return !row.teammate && row.workspaceCreatedAt === null;
  }

  /** Use up an owner invite's one workspace, atomically: of two requests at once, only one gets it. */
  async function claimWorkspace(email: string) {
    if (!inviteOnly) return true;
    const claimed = await db
      .update(schema.invite)
      .set({ workspaceCreatedAt: new Date() })
      .where(and(eq(schema.invite.email, normalize(email)), eq(schema.invite.teammate, false), isNull(schema.invite.workspaceCreatedAt)))
      .returning({ email: schema.invite.email });
    return claimed.length > 0;
  }

  async function inviteEmail(token: string) {
    const [row] = await db
      .select({ email: schema.invite.email })
      .from(schema.invite)
      .where(and(eq(schema.invite.token, token), isNull(schema.invite.acceptedAt)));
    return row?.email ?? null;
  }

  /** Mark the invite used, and add the new user to the workspace that invited them, if any. */
  async function accept(email: string, userId?: string) {
    const [row] = await db
      .update(schema.invite)
      .set({ acceptedAt: new Date() })
      .where(and(eq(schema.invite.email, normalize(email)), isNull(schema.invite.acceptedAt)))
      .returning({ organizationId: schema.invite.organizationId });
    if (row?.organizationId && userId) {
      await db.insert(schema.member).values({ id: crypto.randomUUID(), organizationId: row.organizationId, userId, role: "member", createdAt: new Date() });
    }
  }

  return { inviteOnly, isAdmin, joinWaitlist, waitlist, invite, invites, inviteEmail, canSignUp, accept, mayCreateWorkspace, claimWorkspace };
}
