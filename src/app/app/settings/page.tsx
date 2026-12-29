import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireActor, workspace } from "@/lib/server/session";
import { ConnectGoogle } from "./connect-google";
import { DeleteWorkspace } from "./delete-workspace";
import { InviteTeammate } from "./invite-teammate";
import { SheetDestination } from "./sheet-destination";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const actor = await requireActor();
  const usage = await workspace.usage(actor.orgId);
  const [google] = await db
    .select({ id: schema.account.id })
    .from(schema.account)
    .where(and(eq(schema.account.userId, actor.userId), eq(schema.account.providerId, "google")));
  const [dest] = await db
    .select()
    .from(schema.sheetDestination)
    .where(and(eq(schema.sheetDestination.organizationId, actor.orgId), eq(schema.sheetDestination.userId, actor.userId)));
  const members = await db
    .select({ name: schema.user.name, email: schema.user.email, role: schema.member.role })
    .from(schema.member)
    .innerJoin(schema.user, eq(schema.member.userId, schema.user.id))
    .where(eq(schema.member.organizationId, actor.orgId));
  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_ENABLED === "true";
  const [org] = await db.select({ name: schema.organization.name }).from(schema.organization).where(eq(schema.organization.id, actor.orgId));
  const [me] = await db
    .select({ role: schema.member.role })
    .from(schema.member)
    .where(and(eq(schema.member.organizationId, actor.orgId), eq(schema.member.userId, actor.userId)));
  const isOwner = me?.role === "owner";

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>

      <Section title="Monthly allowance" description="Each workspace can convert a set number of documents a month.">
        <p className="text-sm">
          <span className="font-mono tabular-nums">{usage.used.toLocaleString()}</span> of{" "}
          <span className="font-mono tabular-nums">{usage.limit.toLocaleString()}</span> documents converted this month. The count resets on the 1st
          and doesn&apos;t go down when you delete history.
        </p>
      </Section>

      <Section title="Google Sheets" description="Send converted rows into a spreadsheet in your own Google Drive. The app can only open spreadsheets you pick here or that it creates for you.">
        {!googleEnabled ? (
          <p className="text-sm text-muted">
            Google Sheets isn&apos;t set up in this copy yet. Excel and CSV downloads work without it. To turn it on, follow{" "}
            <code className="rounded bg-spruce-soft px-1.5 py-0.5 text-[13px] text-ink">docs/google-setup.md</code> and restart the app.
          </p>
        ) : !google ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-white px-4 py-3.5 text-sm">
            <p className="text-muted">Connect your Google account to send rows.</p>
            <ConnectGoogle />
          </div>
        ) : (
          <>
            <p className="text-sm font-medium">Google connected</p>
            <SheetDestination destination={dest ? { title: dest.spreadsheetTitle, url: dest.spreadsheetUrl } : null} />
          </>
        )}
      </Section>

      <Section title="Team" description="Everyone here can convert documents and export this workspace's history.">
        <ul className="overflow-hidden rounded-lg border border-line bg-white">
          {members.map((m) => (
            <li key={m.email} className="flex items-center justify-between border-b border-line/70 px-4 py-3 text-sm last:border-0">
              <span>
                <span className="font-medium">{m.name}</span> <span className="text-muted">{m.email}</span>
              </span>
              <span className="text-muted capitalize">{m.role}</span>
            </li>
          ))}
        </ul>
        {(isOwner || me?.role === "admin") && <InviteTeammate />}
      </Section>

      {isOwner && org && (
        <Section title="Delete workspace" description="Remove this workspace and everything converted in it.">
          <DeleteWorkspace organizationId={actor.orgId} name={org.name} />
        </Section>
      )}
    </div>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="mt-12 first-of-type:mt-8">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-1 mb-4 text-sm text-muted">{description}</p>
      {children}
    </section>
  );
}
