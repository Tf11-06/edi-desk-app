import ExcelJS from "exceljs";
import type { Adjustment, AdjustmentLine, ParsedDocument } from "../parsing/types";

export type Cell = string | number | null;
export type Table = { columns: string[]; rows: Cell[][] };
export type ConvertedFile = { fileName: string; parsed: ParsedDocument };
export type Sheet = { name: string; table: Table };

type Column = [name: string, value: (a: Adjustment, l: AdjustmentLine | undefined) => Cell];

// Flat layout: one row per line item, adjustment header repeated, so the
// sheet filters and pivots cleanly and appends without merged cells.
const ADJUSTMENT_COLUMNS: Column[] = [
  ["Partner", (a) => a.tradingPartner],
  ["Invoice #", (a) => a.invoiceNumber],
  ["Order #", (a) => a.orderNumber],
  ["Adjustment #", (a) => a.adjustmentNumber],
  ["Adjustment Date", (a) => a.adjustmentDate],
  ["Invoice Date", (a) => a.invoiceDate],
  ["PO Date", (a) => a.poDate],
  ["Credit/Debit", (a) => a.creditDebit],
  ["Total Amount", (a) => a.amount],
  ["Handling", (a) => a.handling],
  ["Store #", (a) => a.storeNumber],
  ["Vendor #", (a) => a.vendorNumbers.join(" / ")],
  ["Dept #", (a) => a.department],
  ["Returned Goods", (a) => a.returnedGoods],
  ["SKU", (_, l) => l?.sku ?? ""],
  ["Vendor PN", (_, l) => l?.vendorPn ?? ""],
  ["Adj Reason", (_, l) => l?.adjustmentReason ?? ""],
  ["Sellers Inv #", (_, l) => l?.sellersInvoice ?? ""],
  ["Line C/D", (_, l) => l?.creditDebit ?? ""],
  ["QTY", (_, l) => l?.quantity ?? null],
  ["Unit", (_, l) => l?.unit ?? ""],
  ["Unit Price", (_, l) => l?.unitPrice ?? null],
  ["Item Total", (_, l) => l?.itemTotal ?? null],
];

export function toTable(files: ConvertedFile[]): Table {
  const columns = ["File", ...ADJUSTMENT_COLUMNS.map(([name]) => name)];
  const rows: Cell[][] = [];
  for (const { fileName, parsed } of files) {
    if (parsed.type !== "812") continue;
    const a = parsed.adjustment;
    const lines = a.lines.length ? a.lines : [undefined];
    for (const line of lines) rows.push([fileName, ...ADJUSTMENT_COLUMNS.map(([, value]) => value(a, line))]);
  }
  return { columns, rows };
}

/** One sheet per document type. Each new parser adds its own sheet here. */
export function toSheets(files: ConvertedFile[]): Sheet[] {
  const sheets: Sheet[] = [];
  const adjustments = toTable(files);
  if (adjustments.rows.length) sheets.push({ name: "812 Adjustments", table: adjustments });
  return sheets;
}

export function toCsv(table: Table): string {
  const field = (v: Cell) => {
    let s = v === null ? "" : String(v);
    // A text cell starting with = + - @ would run as a formula when the CSV is opened.
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [table.columns, ...table.rows].map((r) => r.map(field).join(",") + "\r\n").join("");
}

export async function toXlsx(sheets: Sheet[]): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  for (const { name, table } of sheets) addSheet(wb, name, table);
  return new Uint8Array(await wb.xlsx.writeBuffer());
}

function addSheet(wb: ExcelJS.Workbook, name: string, table: Table) {
  const sheet = wb.addWorksheet(name.replace(/[\\/?*[\]:]/g, " "), { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.addRow(table.columns).font = { bold: true };
  for (const row of table.rows) sheet.addRow(row);
  sheet.columns.forEach((col, i) => {
    const widest = Math.max(table.columns[i].length, ...table.rows.map((r) => String(r[i] ?? "").length));
    col.width = Math.min(40, widest + 2);
  });
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: table.columns.length } };
}
