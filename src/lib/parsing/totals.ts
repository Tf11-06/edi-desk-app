import type { ParsedDocument } from "./types";

export type TotalsCheck =
  | { status: "match" | "mismatch"; printed: number; lines: number }
  | { status: "unchecked" };

const cents = (n: number) => Math.round(n * 100) / 100;
const direction = (code: string) => (/^C\b/.test(code) ? -1 : /^D\b/.test(code) ? 1 : 0);

/**
 * Do the document's lines add up to the total printed on it, in the direction
 * the header says? Debits count up, credits count down; a credit adjustment's
 * lines must net to a credit.
 */
export function checkTotals(parsed: ParsedDocument): TotalsCheck {
  if (parsed.type !== "812") return { status: "unchecked" };
  const a = parsed.adjustment;
  const header = direction(a.creditDebit);
  if (a.amount === null || header === 0 || a.lines.length === 0) return { status: "unchecked" };

  let net = 0;
  for (const l of a.lines) {
    const sign = direction(l.creditDebit);
    if (sign === 0) return { status: "unchecked" };
    const total = l.itemTotal ?? (l.quantity !== null && l.unitPrice !== null ? l.quantity * l.unitPrice : 0);
    net += sign * Math.abs(total);
  }

  const lines = cents(header * net);
  const printed = Math.abs(a.amount);
  return { status: Math.abs(lines - printed) < 0.005 ? "match" : "mismatch", printed, lines };
}
