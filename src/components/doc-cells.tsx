import { AlertTriangle } from "lucide-react";
import type { TotalsCheck } from "@/lib/parsing/totals";

const TYPE_NAMES: Record<string, string> = {
  "810": "Invoice",
  "812": "Adjustment",
  "820": "Remittance",
  "850": "Purchase order",
  "855": "PO acknowledgment",
  "856": "Ship notice",
  "860": "PO change",
};

export function DocType({ set }: { set: string | null }) {
  if (!set) return <span className="text-muted">—</span>;
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="font-mono text-xs text-muted tabular-nums">{set}</span>
      <span>{TYPE_NAMES[set] ?? "Document"}</span>
    </span>
  );
}

const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The printed total, highlighted when the document's lines add up to it. */
export function Total({ amount, check, fresh = false }: { amount: number | null; check: TotalsCheck; fresh?: boolean }) {
  if (amount === null) return <span className="text-muted">—</span>;
  if (check.status === "match") {
    return (
      <span className="font-mono tabular-nums" title="Lines add up to the printed total">
        <span className={fresh ? "swipe swipe-in" : "swipe"}>{money(amount)}</span>
      </span>
    );
  }
  if (check.status === "mismatch") {
    return (
      <span className="inline-flex flex-col items-end gap-0.5">
        <span className="font-mono tabular-nums">{money(amount)}</span>
        <span className="inline-flex items-center gap-1 text-xs text-amber">
          <AlertTriangle className="size-3" aria-hidden="true" />
          Lines add to <span className="font-mono tabular-nums">{money(check.lines)}</span>
        </span>
      </span>
    );
  }
  return <span className="font-mono tabular-nums">{money(amount)}</span>;
}
