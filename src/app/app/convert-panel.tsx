"use client";

import { CheckCircle2, ChevronRight, FileStack, FileUp, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useRef, useState } from "react";
import { DocType, Total } from "@/components/doc-cells";
import { ExportActions } from "@/components/export-actions";
import { cx } from "@/components/ui";
import { SAMPLE_NAMES } from "@/samples/names";
import { summarize } from "@/lib/parsing/summary";
import { checkTotals } from "@/lib/parsing/totals";
import type { ConvertResult } from "@/lib/workspace/workspace";

type Usage = { used: number; limit: number };

export function ConvertPanel({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [results, setResults] = useState<ConvertResult[]>([]);
  const [pending, setPending] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [usage, setUsage] = useState<Usage | null>(null);

  async function loadSamples() {
    setError("");
    setPending(SAMPLE_NAMES);
    try {
      const files = await Promise.all(
        SAMPLE_NAMES.map(async (name) => {
          const res = await fetch(`/samples/${name}`);
          if (!res.ok) throw new Error("The sample documents are missing. Run `pnpm samples` and try again.");
          return new File([await res.blob()], name, { type: "application/pdf" });
        }),
      );
      await upload(files);
    } catch (e) {
      setPending([]);
      setError(e instanceof Error ? e.message : "Couldn't load the samples.");
    }
  }

  async function upload(list: FileList | File[] | null) {
    const files = Array.from(list ?? []).filter((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
    if (!files.length) return setError("Those weren't PDFs. Drop the PDF exports from your retailer portal.");
    setError("");
    setPending(files.map((f) => f.name));
    const form = new FormData();
    files.forEach((f) => form.append("files", f));
    try {
      const res = await fetch("/api/convert", { method: "POST", body: form });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) throw new Error(json?.error ?? "The upload didn't go through. Try a smaller batch.");
      setResults((prev) => [...json.results, ...prev]);
      setUsage(json.usage);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      // Refresh even after an error: some files may have been saved before it.
      router.refresh();
      setPending([]);
      if (input.current) input.current.value = "";
    }
  }

  const converted = results.filter((r) => r.status === "converted");
  const ids = converted.map((r) => r.id);
  const matched = converted.filter((r) => checkTotals(r.parsed).status === "match").length;
  const overLimit = results.filter((r) => r.status === "over-limit").length;

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold tracking-tight">Convert documents</h1>
      <p className="mt-1.5 text-sm text-muted">Drop a batch of EDI PDFs. Each line becomes a spreadsheet row, and every total is checked against the document.</p>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          upload(e.dataTransfer.files);
        }}
        className={cx(
          "mt-8 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors duration-200",
          dragging ? "border-spruce bg-spruce-soft" : "border-line bg-white hover:border-spruce-500/50",
          pending.length > 0 && "pointer-events-none opacity-70",
        )}
      >
        <FileUp className="size-7 text-spruce" aria-hidden="true" />
        <span className="mt-3 text-[15px] font-medium">
          {pending.length ? `Reading ${pending.length} ${pending.length === 1 ? "file" : "files"}…` : "Drop PDFs here, or choose files"}
        </span>
        <span className="mt-1 text-sm text-muted">812 credit/debit adjustments from Home Depot and Walmart. Up to 100 at a time.</span>
        <input ref={input} type="file" accept="application/pdf,.pdf" multiple className="sr-only" onChange={(e) => upload(e.target.files)} />
      </label>
      {results.length === 0 && pending.length === 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted">
          <span>No PDFs to hand?</span>
          <button
            type="button"
            onClick={loadSamples}
            className="inline-flex items-center gap-1.5 font-semibold text-spruce underline decoration-spruce/30 underline-offset-4 transition-colors hover:decoration-spruce"
          >
            <FileStack className="size-4" aria-hidden="true" />
            Convert the {SAMPLE_NAMES.length} sample documents
          </button>
          <span>Made-up 812s from Home Depot and Walmart, one with a total that doesn&apos;t add up, and an invoice EDI Desk can&apos;t read yet.</span>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      {overLimit > 0 && (
        <p role="status" className="mt-4 rounded-md bg-amber-soft px-3 py-2 text-sm text-amber">
          {overLimit} {overLimit === 1 ? "file wasn't" : "files weren't"} converted because this workspace has used its {usage?.limit.toLocaleString()} documents for the month. Upgrade in Settings to keep going.
        </p>
      )}

      {results.length > 0 && (
        <section className="mt-10" aria-labelledby="batch-heading">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="batch-heading" className="text-base font-semibold">This session</h2>
              <p className="mt-1 text-sm text-muted">
                {converted.length} of {results.length} converted
                {converted.length > 0 && (
                  <>
                    {" · "}
                    <span className="font-medium text-ink">{matched}</span> with lines that add up to the printed total
                  </>
                )}
              </p>
            </div>
            <ExportActions selection={{ ids }} count={ids.length} googleEnabled={googleEnabled} />
          </div>
          <ResultsTable results={results} />
        </section>
      )}
    </div>
  );
}

function ResultsTable({ results }: { results: ConvertResult[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="mt-5 overflow-x-auto rounded-lg border border-line bg-white">
      <table className="w-full min-w-[44rem] text-left text-sm">
        <thead className="border-b border-line text-xs text-muted">
          <tr>
            <th scope="col" className="w-8 py-2.5 pl-4 font-medium"><span className="sr-only">Status</span></th>
            <th scope="col" className="px-3 py-2.5 font-medium">File</th>
            <th scope="col" className="px-3 py-2.5 font-medium">Type</th>
            <th scope="col" className="px-3 py-2.5 font-medium">Partner</th>
            <th scope="col" className="px-3 py-2.5 font-medium">Document #</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">Lines</th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody>
          {results.map((r, i) => {
            if (r.status !== "converted") {
              return (
                <tr key={i} className="border-b border-line/70 last:border-0">
                  <td className="py-2.5 pl-4"><XCircle className="size-4 text-danger" aria-label="Not converted" /></td>
                  <td className="max-w-56 truncate px-3 py-2.5">{r.fileName}</td>
                  <td colSpan={5} className="px-3 py-2.5 text-muted">{r.status === "over-limit" ? "Monthly allowance used" : r.error}</td>
                </tr>
              );
            }
            const s = summarize(r.parsed);
            const lines = r.parsed.type === "812" ? r.parsed.adjustment.lines : [];
            const expanded = open === r.id;
            return (
              <Fragment key={r.id}>
                <tr className={cx("border-b border-line/70 last:border-0", expanded ? "bg-spruce-soft/50" : "hover:bg-spruce-soft/40")}>
                  <td className="py-2.5 pl-4"><CheckCircle2 className="size-4 text-spruce" aria-label="Converted" /></td>
                  <td className="max-w-56 px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => setOpen(expanded ? null : r.id)}
                      aria-expanded={expanded}
                      className="inline-flex max-w-full items-center gap-1.5 text-left hover:text-spruce"
                      title={r.fileName}
                    >
                      <ChevronRight className={cx("size-3.5 shrink-0 text-muted transition-transform duration-200", expanded && "rotate-90")} aria-hidden="true" />
                      <span className="truncate">{r.fileName}</span>
                    </button>
                  </td>
                  <td className="px-3 py-2.5"><DocType set={s.transactionSet} /></td>
                  <td className="px-3 py-2.5">{s.tradingPartner ?? <span className="text-muted">—</span>}</td>
                  <td className="px-3 py-2.5 font-mono tabular-nums">{s.documentNumber || <span className="text-muted">—</span>}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">{lines.length}</td>
                  <td className="px-4 py-2.5 text-right"><Total amount={s.amount} check={checkTotals(r.parsed)} fresh /></td>
                </tr>
                {expanded && (
                  <tr className="border-b border-line/70 bg-spruce-soft/25">
                    <td />
                    <td colSpan={6} className="px-3 pt-1 pb-4">
                      <LineItems result={r} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The rows a document becomes, and the arithmetic behind its total. */
function LineItems({ result }: { result: Extract<ConvertResult, { status: "converted" }> }) {
  if (result.parsed.type !== "812") return null;
  const a = result.parsed.adjustment;
  const check = checkTotals(result.parsed);
  return (
    <div className="max-w-3xl">
      <table className="w-full text-[13px]">
        <thead className="text-xs text-muted">
          <tr className="border-b border-line">
            <th scope="col" className="py-2 pr-3 text-left font-medium">Line</th>
            <th scope="col" className="py-2 pr-3 text-left font-medium">Reason</th>
            <th scope="col" className="py-2 pr-3 text-left font-medium">SKU</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Qty</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Unit price</th>
            <th scope="col" className="py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {a.lines.map((l, i) => (
            <tr key={i} className="border-b border-line/60">
              <td className="py-1.5 pr-3">{l.kind === "credit" ? "Credit" : "Debit"}</td>
              <td className="py-1.5 pr-3 font-mono tabular-nums">{l.adjustmentReason || "—"}</td>
              <td className="py-1.5 pr-3 font-mono tabular-nums">{l.sku || <span className="text-muted">—</span>}</td>
              <td className="py-1.5 pr-3 text-right font-mono tabular-nums">{l.quantity ?? ""}</td>
              <td className="py-1.5 pr-3 text-right font-mono tabular-nums">{l.unitPrice !== null ? money(l.unitPrice) : ""}</td>
              <td className="py-1.5 text-right font-mono tabular-nums">
                {l.itemTotal !== null ? (l.kind === "credit" ? `−${money(Math.abs(l.itemTotal))}` : money(l.itemTotal)) : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {check.status !== "unchecked" && (
        <dl className="mt-2 ml-auto grid w-64 grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-[13px]">
          <dt className="text-muted">Lines net to</dt>
          <dd className="text-right font-mono tabular-nums">{money(check.lines)}</dd>
          <dt className="text-muted">Printed on the document</dt>
          <dd className="text-right font-mono font-semibold tabular-nums">{money(check.printed)}</dd>
          <dt className={cx("col-span-2 mt-1 text-xs", check.status === "match" ? "text-spruce" : "text-amber")}>
            {check.status === "match" ? "They agree, so this total is marked as checked." : "They don't agree. Check this one against the PDF before you rely on it."}
          </dt>
        </dl>
      )}
    </div>
  );
}
