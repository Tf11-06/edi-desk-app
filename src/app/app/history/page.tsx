import { requireActor, workspace } from "@/lib/server/session";
import { HistoryTable } from "./history-table";

export const metadata = { title: "History" };

export default async function HistoryPage() {
  const actor = await requireActor();
  const [rows, counts] = await Promise.all([workspace.history(actor.orgId), workspace.counts(actor.orgId)]);
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold tracking-tight">History</h1>
      <p className="mt-1.5 text-sm text-muted">Every document this workspace has converted. We keep what was read, never the PDF itself.</p>
      <HistoryTable rows={rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))} counts={counts} googleEnabled={process.env.NEXT_PUBLIC_GOOGLE_ENABLED === "true"} />
    </div>
  );
}
