import { notFound } from "next/navigation";
import { access, INVITE_ONLY, inviteUrl } from "@/lib/server/access";
import { getSession, requireActor, workspace } from "@/lib/server/session";
import { InvitePanel } from "./invite-panel";

export const metadata = { title: "Early access" };

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

export default async function AdminPage() {
  await requireActor();
  const session = await getSession();
  if (!INVITE_ONLY || !session || !access.isAdmin(session.user.email)) notFound();

  const [waitlist, invites, unsupported] = await Promise.all([access.waitlist(), access.invites(), workspace.unsupportedSummary()]);

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold tracking-tight">Early access</h1>
      <p className="mt-1.5 text-sm text-muted">
        Only you can see this page. Invite a vendor, then send them their link yourself. Each link works once, for that email.
      </p>

      <InvitePanel
        waitlist={waitlist.map((w) => ({ email: w.email, company: w.company, note: [w.retailers, w.monthlyVolume && `${w.monthlyVolume} a month`, w.note].filter(Boolean).join(" · ") || null, joined: dateFmt.format(w.createdAt), invited: w.invited }))}
        invites={invites.map((i) => ({ email: i.email, url: inviteUrl(i.token), sent: dateFmt.format(i.createdAt), accepted: i.accepted }))}
      />

      <section className="mt-12" aria-labelledby="unsupported-heading">
        <h2 id="unsupported-heading" className="text-base font-semibold">Forms people tried that aren&apos;t supported yet</h2>
        <p className="mt-1 text-sm text-muted">The first line of text on each rejected document, across every workspace. The top of this list is the next parser to build.</p>
        {unsupported.length === 0 ? (
          <p className="mt-3 text-sm text-muted">None yet.</p>
        ) : (
          <ul className="mt-4 overflow-hidden rounded-lg border border-line bg-white">
            {unsupported.map((u) => (
              <li key={u.title} className="flex items-baseline justify-between gap-4 border-b border-line/70 px-4 py-2.5 text-sm last:border-0">
                <span className="truncate">{u.title}</span>
                <span className="shrink-0 text-muted">
                  <span className="font-mono tabular-nums">{u.count}</span> {u.count === 1 ? "file" : "files"}, <span className="font-mono tabular-nums">{u.workspaces}</span>{" "}
                  {u.workspaces === 1 ? "workspace" : "workspaces"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
