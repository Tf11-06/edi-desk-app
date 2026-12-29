import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Logo } from "@/components/logo";
import { AppNav } from "./nav";
import { access, INVITE_ONLY } from "@/lib/server/access";
import { getSession, requireActor, workspace } from "@/lib/server/session";
import { PLANS } from "@/lib/workspace/plans";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  const [org] = await db.select({ name: schema.organization.name }).from(schema.organization).where(eq(schema.organization.id, actor.orgId));
  const usage = await workspace.usage(actor.orgId);
  const session = await getSession();
  const isAdmin = INVITE_ONLY && !!session && access.isAdmin(session.user.email);
  const pct = Math.min(100, Math.round((usage.used / usage.limit) * 100));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="flex flex-col bg-spruce px-4 py-5 text-white lg:sticky lg:top-0 lg:h-dvh">
        <div className="flex items-center justify-between px-2 lg:block">
          <Logo tone="light" />
          <p className="truncate text-sm text-white/70 lg:mt-5">{org?.name}</p>
        </div>
        <AppNav isAdmin={isAdmin} />
        <div className="mt-auto hidden rounded-md bg-white/[0.07] p-3 lg:block">
          <p className="flex items-baseline justify-between text-xs text-white/75">
            <span>{PLANS[usage.plan].name}</span>
            <span className="font-mono tabular-nums">
              {usage.used.toLocaleString()} / {usage.limit.toLocaleString()}
            </span>
          </p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/15" role="meter" aria-label="Documents this month" aria-valuenow={usage.used} aria-valuemin={0} aria-valuemax={usage.limit}>
            <div className={`h-full rounded-full ${pct >= 90 ? "bg-highlighter" : "bg-white/70"}`} style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-xs text-white/60">Documents this month</p>
        </div>
      </aside>
      <main className="min-w-0 px-5 py-8 sm:px-10 lg:py-10">{children}</main>
    </div>
  );
}
