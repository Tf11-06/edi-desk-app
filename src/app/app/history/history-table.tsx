"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DocType, Total } from "@/components/doc-cells";
import { ExportActions, type Selection } from "@/components/export-actions";
import { Button } from "@/components/ui";
import type { HistoryRow } from "@/lib/workspace/workspace";

type Row = Omit<HistoryRow, "createdAt"> & { createdAt: string };

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

type Counts = { total: number; byType: Record<string, number> };

export function HistoryTable({ rows, counts, googleEnabled }: { rows: Row[]; counts: Counts; googleEnabled: boolean }) {
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const router = useRouter();

  async function deleteSelected() {
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await fetch("/api/documents", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [...selected] }) });
      if (!res.ok) throw new Error();
      setSelected(new Set());
      setConfirming(false);
      router.refresh();
    } catch {
      setDeleteError("Couldn't delete those. Check your connection and try again.");
    } finally {
      setDeleting(false);
    }
  }

  const types = Object.keys(counts.byType).sort();
  const visible = filter === "all" ? rows : rows.filter((r) => r.transactionSet === filter);
  const allSelected = visible.length > 0 && visible.every((r) => selected.has(r.id));
  const filteredTotal = filter === "all" ? counts.total : (counts.byType[filter] ?? 0);
  // With nothing ticked, export everything the filter covers, not just the rows loaded on this page.
  const selection: Selection = selected.size ? { ids: [...selected] } : filter === "all" ? { all: true } : { all: true, transactionSet: filter };
  const exportCount = selected.size || filteredTotal;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (rows.length === 0) {
    return (
      <div className="mt-10 rounded-lg border border-line bg-white px-6 py-14 text-center">
        <p className="font-medium">Nothing converted yet</p>
        <p className="mt-1 text-sm text-muted">Documents you convert show up here, ready to export again.</p>
        <Link href="/app" className="mt-5 inline-flex h-9 items-center rounded-md bg-spruce px-3.5 text-sm font-medium text-white hover:bg-spruce-700">
          Convert documents
        </Link>
      </div>
    );
  }

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by document type">
          {["all", ...types].map((t) => (
            <button
              key={t}
              onClick={() => {
                setFilter(t);
                setSelected(new Set());
              }}
              aria-pressed={filter === t}
              className={`h-8 rounded-full border px-3 text-sm transition-colors ${
                filter === t ? "border-spruce bg-spruce text-white" : "border-line bg-white text-ink hover:border-spruce-500/50"
              }`}
            >
              {t === "all" ? `All ${counts.total.toLocaleString()}` : `${t} · ${(counts.byType[t] ?? 0).toLocaleString()}`}
            </button>
          ))}
        </div>
        <div className="flex flex-col items-end gap-1">
          <ExportActions selection={selection} count={exportCount} googleEnabled={googleEnabled} />
          <div className="flex items-center gap-3">
            <p className="text-xs text-muted">{selected.size ? `${selected.size} selected` : `Exports all ${filteredTotal.toLocaleString()}`}</p>
            {selected.size > 0 &&
              (confirming ? (
                <>
                  <Button className="h-7 px-2.5 text-xs" onClick={() => setConfirming(false)}>Keep them</Button>
                  <Button className="h-7 border-danger/30 px-2.5 text-xs text-danger hover:border-danger/60 hover:bg-danger-soft" disabled={deleting} onClick={deleteSelected}>
                    {deleting ? "Deleting…" : `Delete ${selected.size} for good`}
                  </Button>
                </>
              ) : (
                <Button variant="ghost" className="h-7 px-2 text-xs text-danger hover:bg-danger-soft" onClick={() => setConfirming(true)}>
                  <Trash2 aria-hidden="true" />
                  Delete
                </Button>
              ))}
          </div>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-line text-xs text-muted">
            <tr>
              <th scope="col" className="w-10 py-2.5 pl-4">
                <input
                  type="checkbox"
                  aria-label="Select all shown"
                  className="size-4 accent-spruce"
                  checked={allSelected}
                  onChange={() => setSelected(allSelected ? new Set() : new Set(visible.map((r) => r.id)))}
                />
              </th>
              <th scope="col" className="px-3 py-2.5 font-medium">Converted</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Type</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Document #</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Partner</th>
              <th scope="col" className="hidden px-3 py-2.5 font-medium xl:table-cell">File</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.id} className={`border-b border-line/70 last:border-0 ${selected.has(r.id) ? "bg-spruce-soft/70" : "hover:bg-spruce-soft/40"}`}>
                <td className="py-2.5 pl-4">
                  <input type="checkbox" aria-label={`Select ${r.fileName}`} className="size-4 accent-spruce" checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
                </td>
                <td className="px-3 py-2.5 whitespace-nowrap text-muted">{dateFmt.format(new Date(r.createdAt))}</td>
                <td className="px-3 py-2.5"><DocType set={r.transactionSet} /></td>
                <td className="px-3 py-2.5 whitespace-nowrap">
                  <span className="font-mono tabular-nums">{r.documentNumber || <span className="text-muted">—</span>}</span>
                  {r.duplicate && (
                    <span className="ml-2 rounded-full bg-amber-soft px-2 py-0.5 text-xs text-amber" title="Another document in history has the same type, number and total">
                      Duplicate
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5">{r.tradingPartner || <span className="text-muted">—</span>}</td>
                <td className="hidden max-w-48 truncate px-3 py-2.5 text-muted xl:table-cell" title={r.fileName}>{r.fileName}</td>
                <td className="px-4 py-2.5 text-right"><Total amount={r.amount} check={r.check} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {deleteError && <p role="alert" className="mt-3 text-sm text-danger">{deleteError}</p>}
      {counts.total > rows.length && (
        <p className="mt-3 text-sm text-muted">
          Showing the latest {rows.length.toLocaleString()} of {counts.total.toLocaleString()}. Exports with nothing ticked include all of them.
        </p>
      )}
    </section>
  );
}
