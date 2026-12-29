import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { createWorkspaceService, type Actor } from "@/lib/workspace/workspace";

export const workspace = createWorkspaceService(db);

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/**
 * The workspace a session may act in. Membership is checked on every request:
 * a session keeps its active workspace after its user is removed from it.
 * Without a usable active workspace, fall back to the person's own (a teammate
 * who just signed up joins theirs after their first session already exists).
 */
async function activeWorkspace(session: NonNullable<Awaited<ReturnType<typeof getSession>>>) {
  const orgId = session.session.activeOrganizationId;
  if (orgId && (await workspace.isMember(orgId, session.user.id))) return orgId;
  return workspace.firstWorkspace(session.user.id);
}

/** The signed-in user and their active workspace, or null. */
export async function getActor(): Promise<Actor | null> {
  const session = await getSession();
  if (!session) return null;
  const orgId = await activeWorkspace(session);
  return orgId ? { userId: session.user.id, orgId } : null;
}

/** For pages: send people without a session or workspace to the right step. */
export async function requireActor(): Promise<Actor> {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const orgId = await activeWorkspace(session);
  if (!orgId) redirect("/onboarding");
  return { userId: session.user.id, orgId };
}
