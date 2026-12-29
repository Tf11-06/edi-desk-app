// EDI 812 Credit/Debit Adjustment, as exported to PDF by the retailer's
// EDI portal. The page is a fixed form: label/value pairs on the left, a
// sidebar of stacked label/value pairs on the right, then a line-item table
// whose columns are found from the header row's x positions.
import type { TextRun } from "./pdf-text";
import type { Adjustment, AdjustmentLine } from "./types";

const SAME_LINE = 2.5;
// The code's first line sits a little above the row's middle; cells reach about a line and a half either side.
const ROW_ANCHOR_OFFSET = 4;
const MAX_ROW_REACH = 16;

export function is812(runs: TextRun[]): boolean {
  const texts = new Set(runs.map((r) => r.text));
  return texts.has("812") && runs.some((r) => r.text.startsWith("Credit/Debit Adjustment"));
}

export function parse812(runs: TextRun[]): { adjustment: Adjustment; warnings: string[] } {
  const warnings: string[] = [];
  const inline = (label: string) => inlineValue(runs, label);

  const [invoiceNumber = "", orderNumber = ""] = splitPair(inline("INVOICE NUMBER / ORDER NUMBER:"));
  const [invoiceDate = "", poDate = ""] = splitPair(inline("INVOICE DATE / PO DATE:"));

  const adjustment: Adjustment = {
    adjustmentNumber: inline("ADJUSTMENT NUMBER:"),
    adjustmentDate: below(runs, "ADJUSTMENT DATE:", 16).find((t) => /^\d{4}-\d{2}-\d{2}$/.test(t)) ?? "",
    amount: toNumber(inline("AMOUNT:")),
    handling: inline("HANDLING:"),
    creditDebit: inline("CREDIT DEBIT:"),
    invoiceNumber,
    orderNumber,
    invoiceDate,
    poDate,
    vendorNumbers: vendorNumbers(below(runs, "VENDOR NUMBER:", 22)),
    department: below(runs, "DEPARTMENT NUMBER:", 16).find((t) => /^\d+$/.test(t)) ?? "",
    storeNumber: runs.map((r) => /StoreNumber:\s*(\d+)/.exec(r.text)?.[1]).find(Boolean) ?? "",
    returnedGoods: below(runs, "RETURNED GOODS:", 10).find((t) => !t.endsWith(":")) ?? "",
    tradingPartner: tradingPartner(runs),
    lines: lineItems(runs),
  };

  if (!adjustment.invoiceNumber && !adjustment.adjustmentNumber) warnings.push("Missing invoice number.");
  if (adjustment.lines.length === 0) warnings.push("No debit items or credit line found.");
  return { adjustment, warnings };
}

const RETAILERS: [RegExp, string][] = [
  [/\bWALMART\b|\bWAL-MART\b/i, "Walmart"],
  [/\bHOME DEPOT\b/i, "Home Depot"],
  [/\bLOWE'?S\b/i, "Lowe's"],
  [/\bTARGET CORP/i, "Target"],
];

function tradingPartner(runs: TextRun[]): string {
  for (const [pattern, name] of RETAILERS) if (runs.some((r) => pattern.test(r.text))) return name;
  return "";
}

// ─── header fields ───────────────────────────────────────────────────────────

function findLabel(runs: TextRun[], label: string): TextRun | undefined {
  return runs.find((r) => r.text.startsWith(label));
}

/** Value printed to the right of a label on the same line (left header block). */
function inlineValue(runs: TextRun[], label: string): string {
  const run = findLabel(runs, label);
  if (!run) return "";
  const rest = run.text.slice(label.length).trim();
  if (rest) return rest;
  return runs
    .filter((r) => r !== run && Math.abs(r.y - run.y) < SAME_LINE && r.x > run.x + run.width && r.x < 300)
    .sort((a, b) => a.x - b.x)
    .map((r) => r.text)
    .join(" ");
}

/** Values stacked under a sidebar label, in reading order. */
function below(runs: TextRun[], label: string, depth: number): string[] {
  const run = findLabel(runs, label);
  if (!run) return [];
  const rest = run.text.slice(label.length).trim();
  const under = runs
    .filter((r) => r !== run && Math.abs(r.x - run.x) < 6 && r.y > run.y + 1 && r.y <= run.y + depth)
    .sort((a, b) => a.y - b.y)
    .map((r) => r.text);
  return rest ? [rest, ...under] : under;
}

function vendorNumbers(values: string[]): string[] {
  const [first, second] = values.filter((v) => /^\w+$/.test(v));
  if (!first) return [];
  return second && /^\d/.test(second) ? [first, second] : [first];
}

function splitPair(value: string): string[] {
  return value.split("/").map((s) => s.trim());
}

/** "1,234.56", "$25.00", "25.00-" and "(25.00)" all read as numbers; the last two as negative. */
function toNumber(value: string): number | null {
  let v = value.replace(/[,\s$]/g, "");
  let sign = 1;
  if (/^\(.*\)$/.test(v)) [v, sign] = [v.slice(1, -1), -1];
  if (v.endsWith("-")) [v, sign] = [v.slice(0, -1), -sign];
  const n = Number(v);
  return v && Number.isFinite(n) ? sign * n : null;
}

// ─── line-item table ─────────────────────────────────────────────────────────

type Column = "sku" | "vendorPn" | "upc" | "reason" | "description" | "sellers" | "creditDebit" | "qty" | "price" | "priceDiff" | "total";

// Header words that start each column, matched against the header row.
const COLUMN_HEADS: [Column, (t: string) => boolean][] = [
  ["sku", (t) => t === "SKU"],
  ["vendorPn", (t) => t.startsWith("VENDOR")],
  ["upc", (t) => t.startsWith("UPC")],
  ["reason", (t) => t.startsWith("ADJUSTMENT")],
  ["description", (t) => t.startsWith("DESCRIPTION")],
  ["sellers", (t) => t.startsWith("SELLERS")],
  ["creditDebit", (t) => t.startsWith("CREDIT")],
  ["qty", (t) => t === "QTY"],
  ["price", (t) => t.startsWith("UNIT PRICE")],
  ["priceDiff", (t) => t.startsWith("UNIT")],
  ["total", (t) => t.startsWith("ITEM")],
];

function lineItems(runs: TextRun[]): AdjustmentLine[] {
  const skuHead = runs.find((r) => r.text === "SKU");
  if (!skuHead) return [];
  const headerRuns = runs.filter((r) => Math.abs(r.y - skuHead.y) < 14);
  const headerBottom = Math.max(...headerRuns.map((r) => r.y));

  // Each column starts at its header word's x. When a header word repeats
  // (DESCRIPTION, ITEM), the rightmost match after the previous column wins.
  const starts: [Column, number][] = [];
  let minX = skuHead.x - 1;
  for (const [col, match] of COLUMN_HEADS) {
    const head = headerRuns.filter((r) => match(r.text) && r.x >= minX).sort((a, b) => a.x - b.x)[0];
    if (!head) continue;
    starts.push([col, head.x]);
    minX = head.x + 1;
  }
  const columnOf = (x: number): Column | undefined => {
    let found: Column | undefined;
    for (const [col, start] of starts) if (x >= start - 1.5) found = col;
    return found;
  };

  const tableEnd = runs.find((r) => r.text.startsWith("ALLOWANCE AND CHARGES"))?.y ?? Infinity;
  const body = runs.filter((r) => r.y > headerBottom + 1 && r.y < tableEnd && columnOf(r.x));

  // Every line starts with its credit/debit code ("C -" / "D -"), so each code
  // anchors a row. Wrapped cells (a two-line reason) can't split or merge rows.
  const anchors = body
    .filter((r) => columnOf(r.x) === "creditDebit" && /^[CD]\s*-/.test(r.text))
    .map((r) => r.y + ROW_ANCHOR_OFFSET)
    .sort((a, b) => a - b);
  const rows: TextRun[][] = anchors.map(() => []);
  for (const r of body) {
    let best = -1;
    for (let i = 0; i < anchors.length; i++) {
      if (best < 0 || Math.abs(r.y - anchors[i]) < Math.abs(r.y - anchors[best])) best = i;
    }
    // Text far from every line (a footer, a stray note) belongs to none of them.
    if (best >= 0 && Math.abs(r.y - anchors[best]) <= MAX_ROW_REACH) rows[best].push(r);
  }

  return rows.map((row) => toLine(row, columnOf));
}

function toLine(row: TextRun[], columnOf: (x: number) => Column | undefined): AdjustmentLine {
  const cell = (col: Column) => readingOrder(row.filter((r) => columnOf(r.x) === col));
  const spaced = (col: Column) => cell(col).join(" ").replace(/\s+/g, " ").trim();
  const joined = (col: Column) => cell(col).join("").replace(/\s+/g, "");

  const reason = spaced("reason");
  const qty = /QTY:\s*(\d+)/.exec(spaced("qty"));
  const priceText = joined("price");
  const price = /CostPrice:([\d.]+)/.exec(priceText) ?? /([\d.]+)/.exec(priceText);

  return {
    kind: /^C\b/.test(spaced("creditDebit")) ? "credit" : "debit",
    sku: joined("sku"),
    vendorPn: joined("vendorPn"),
    adjustmentReason: reason,
    sellersInvoice: spaced("sellers"),
    creditDebit: spaced("creditDebit"),
    quantity: qty ? Number(qty[1]) : null,
    unit: qty ? "EA" : "",
    unitPrice: price ? toNumber(price[1].replace(/\.$/, "")) : null,
    itemTotal: toNumber(joined("total")),
  };
}

function readingOrder(runs: TextRun[]): string[] {
  return [...runs]
    .sort((a, b) => (Math.abs(a.y - b.y) < SAME_LINE ? a.x - b.x : a.y - b.y))
    .map((r) => r.text);
}
