/**
 * Made-up sample documents for trying EDI Desk without real ones. They follow
 * the layout of a retailer portal's 812 export closely enough for the real
 * parser to read, but every company, number and amount is invented.
 *
 * `pnpm samples` writes them to public/samples/, where the app's
 * "Try the sample documents" button and the README pick them up.
 */

type Text = { x: number; y: number; text: string; bold?: boolean; size?: number; gray?: boolean };
type Rule = { x1: number; y1: number; x2: number; y2: number; width?: number };
type Fill = { x: number; y: number; w: number; h: number; shade: number };

/** A US Letter page drawn from the top-left in points: text, hairline rules and tinted bands. */
function drawPdf({ texts, rules = [], fills = [] }: { texts: Text[]; rules?: Rule[]; fills?: Fill[] }): Uint8Array {
  const H = 792;
  const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const ops: string[] = [];
  for (const f of fills) ops.push(`${f.shade} g ${f.x} ${H - f.y - f.h} ${f.w} ${f.h} re f`);
  ops.push("0 g");
  for (const r of rules) ops.push(`${r.width ?? 0.5} w ${r.x1} ${H - r.y1} m ${r.x2} ${H - r.y2} l S`);
  ops.push("BT");
  for (const t of texts) {
    ops.push(`${t.gray ? "0.35" : "0"} g /${t.bold ? "F2" : "F1"} ${t.size ?? 7} Tf 1 0 0 1 ${t.x} ${H - t.y} Tm (${esc(t.text)}) Tj`);
  }
  ops.push("ET");
  const stream = ops.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

export type SampleLine = {
  kind: "C" | "D";
  reason: string;
  sku?: string;
  vendorPn?: string;
  qty?: number;
  unitPrice?: string;
  total: string;
};

export type Sample812 = {
  partner: string;
  adjustmentNumber: string;
  adjustmentDate: string;
  amount: string;
  creditDebit: "C - Credit" | "D - Debit";
  invoice: string;
  order: string;
  invoiceDate: string;
  poDate: string;
  vendor: [string, string];
  department: string;
  store: string;
  lines: SampleLine[];
};

const L = 39; // left margin
const R = 573; // right edge

/** Draws one 812 in the portal's layout. Positions match what the parser expects of real exports. */
export function build812(d: Sample812): Uint8Array {
  const texts: Text[] = [
    { x: L, y: 46, text: d.partner.toUpperCase(), bold: true, size: 9 },
    { x: L, y: 56, text: "EDI DOCUMENT EXPORT", gray: true, size: 6 },
    { x: L, y: 74, text: "Credit/Debit Adjustment", bold: true, size: 13 },
    { x: L, y: 98, text: "812", bold: true, size: 10 },
    { x: L, y: 118, text: "ADJUSTMENT NUMBER:" }, { x: 173, y: 118, text: d.adjustmentNumber },
    { x: L, y: 128, text: "AMOUNT:" }, { x: 173, y: 128, text: d.amount },
    { x: L, y: 138, text: "HANDLING:" }, { x: 173, y: 138, text: "A - Off Invoice" },
    { x: L, y: 148, text: "CREDIT DEBIT:" }, { x: 173, y: 148, text: d.creditDebit },
    { x: L, y: 159, text: "INVOICE NUMBER / ORDER NUMBER:" }, { x: 173, y: 159, text: `${d.invoice} / ${d.order}` },
    { x: L, y: 169, text: "INVOICE DATE / PO DATE:" }, { x: 173, y: 169, text: `${d.invoiceDate} / ${d.poDate}` },
    { x: 315, y: 65, text: "ADJUSTMENT DATE:" }, { x: 315, y: 73, text: d.adjustmentDate },
    { x: 315, y: 107, text: "VENDOR NUMBER:" }, { x: 315, y: 116, text: d.vendor[0] }, { x: 315, y: 124, text: d.vendor[1] },
    { x: 430, y: 111, text: "DEPARTMENT NUMBER:" }, { x: 430, y: 120, text: d.department },
    { x: 315, y: 146, text: "RETURNED GOODS:" },
    { x: 57, y: 297, text: "SKU" }, { x: 101, y: 293, text: "VENDOR" }, { x: 101, y: 301, text: "PART #" },
    { x: 131, y: 293, text: "UPC" }, { x: 157, y: 293, text: "ADJUSTMENT" }, { x: 157, y: 301, text: "REASON" },
    { x: 208, y: 289, text: "DESCRIPTION" }, { x: 248, y: 293, text: "SELLERS" }, { x: 248, y: 301, text: "INVOICE" },
    { x: 292, y: 293, text: "CREDIT" }, { x: 292, y: 301, text: "DEBIT" }, { x: 327, y: 297, text: "QTY" },
    { x: 434, y: 293, text: "UNIT PRICE" }, { x: 516, y: 285, text: "UNIT" }, { x: 547, y: 293, text: "ITEM" }, { x: 547, y: 301, text: "TOTAL" },
  ];
  const rules: Rule[] = [
    { x1: L, y1: 82, x2: R, y2: 82, width: 1.2 },
    { x1: L, y1: 180, x2: R, y2: 180 },
    { x1: L, y1: 278, x2: R, y2: 278 },
    { x1: L, y1: 308, x2: R, y2: 308 },
  ];
  const fills: Fill[] = [{ x: L, y: 278, w: R - L, h: 30, shade: 0.93 }];

  let y = 330;
  for (const line of d.lines) {
    const dx = line.kind === "C" ? "C -" : "D -";
    const word = line.kind === "C" ? "Credit" : "Debit";
    texts.push({ x: 157, y, text: line.reason }, { x: 248, y, text: d.invoice }, { x: 292, y: y - 5, text: dx }, { x: 292, y: y + 5, text: word });
    if (line.sku) texts.push({ x: 57, y, text: line.sku });
    if (line.vendorPn) texts.push({ x: 101, y, text: line.vendorPn });
    if (line.qty !== undefined) texts.push({ x: 327, y: y - 10, text: "CREDIT DEBIT QTY:" }, { x: 397, y: y - 10, text: `${line.qty} EA -` }, { x: 327, y, text: "Each" });
    if (line.unitPrice) texts.push({ x: 434, y: y - 10, text: "UCP - Unit Cost Price:" }, { x: 505, y: y - 10, text: line.unitPrice });
    texts.push({ x: 547, y, text: line.total });
    rules.push({ x1: L, y1: y + 14, x2: R, y2: y + 14, width: 0.25 });
    y += 32;
  }

  texts.push(
    { x: 38, y: y + 12, text: "ALLOWANCE AND CHARGES INFORMATION:", bold: true },
    { x: 38, y: y + 34, text: `ST - StoreNumber: ${d.store}` },
    { x: L, y: 760, text: "Sample document generated for EDI Desk. All companies, numbers and amounts are fictitious.", gray: true, size: 6 },
  );
  return drawPdf({ texts, rules, fills });
}

/** An 810 invoice: a real EDI type the app doesn't read yet, to show how it's set aside. */
export function build810(): Uint8Array {
  const texts: Text[] = [
    { x: L, y: 46, text: "NORTHWIND HARDWARE SUPPLY", bold: true, size: 9 },
    { x: L, y: 74, text: "Invoice", bold: true, size: 13 },
    { x: L, y: 98, text: "810", bold: true, size: 10 },
    { x: L, y: 118, text: "INVOICE NUMBER:" }, { x: 173, y: 118, text: "INV-20931" },
    { x: L, y: 128, text: "INVOICE DATE:" }, { x: 173, y: 128, text: "2026-03-02" },
    { x: L, y: 138, text: "PO NUMBER:" }, { x: 173, y: 138, text: "4500918273" },
    { x: L, y: 148, text: "TOTAL AMOUNT:" }, { x: 173, y: 148, text: "1,284.00" },
    { x: L, y: 760, text: "Sample document generated for EDI Desk. All companies, numbers and amounts are fictitious.", gray: true, size: 6 },
  ];
  return drawPdf({ texts, rules: [{ x1: L, y1: 82, x2: R, y2: 82, width: 1.2 }] });
}

const HD = "The Home Depot";
const vendor: [string, string] = ["000482913", "771205"];

export const SAMPLE_812S: Record<string, Sample812> = {
  "home-depot-812-40117": {
    partner: HD, adjustmentNumber: "0", adjustmentDate: "2026-02-17", amount: "51.50", creditDebit: "D - Debit",
    invoice: "40117", order: "1100274551", invoiceDate: "2026-01-28", poDate: "2026-01-26", vendor, department: "28", store: "9214",
    lines: [
      { kind: "C", reason: "24", total: "7.50" },
      { kind: "D", reason: "01", sku: "1004418823", vendorPn: "NW-2210", qty: 8, unitPrice: "0.25", total: "2.00" },
      { kind: "D", reason: "06", sku: "1004418861", vendorPn: "NW-2218", qty: 6, unitPrice: "9.50", total: "57.00" },
    ],
  },
  "home-depot-812-40152": {
    partner: HD, adjustmentNumber: "0", adjustmentDate: "2026-03-04", amount: "212.40", creditDebit: "D - Debit",
    invoice: "40152", order: "1100281907", invoiceDate: "2026-02-11", poDate: "2026-02-09", vendor, department: "28", store: "0618",
    lines: [
      { kind: "D", reason: "06", sku: "1004418823", vendorPn: "NW-2210", qty: 24, unitPrice: "4.85", total: "116.40" },
      { kind: "D", reason: "06", sku: "1004419002", vendorPn: "NW-3105", qty: 12, unitPrice: "8.00", total: "96.00" },
    ],
  },
  "home-depot-812-40188": {
    partner: HD, adjustmentNumber: "0", adjustmentDate: "2026-03-11", amount: "36.00", creditDebit: "C - Credit",
    invoice: "40188", order: "1100290034", invoiceDate: "2026-02-20", poDate: "2026-02-18", vendor, department: "28", store: "4471",
    lines: [
      { kind: "C", reason: "24", total: "41.50" },
      { kind: "D", reason: "01", sku: "1004419117", vendorPn: "NW-4020", qty: 50, unitPrice: "0.11", total: "5.50" },
    ],
  },
  "home-depot-812-40203": {
    partner: HD, adjustmentNumber: "0", adjustmentDate: "2026-03-18", amount: "250.00", creditDebit: "D - Debit",
    invoice: "40203", order: "1100296618", invoiceDate: "2026-02-27", poDate: "2026-02-25", vendor, department: "28", store: "1390",
    lines: [
      { kind: "C", reason: "24", total: "35.00" },
      { kind: "D", reason: "06", sku: "1004418861", vendorPn: "NW-2218", qty: 40, unitPrice: "6.25", total: "250.00" },
    ],
  },
  "walmart-812-5530021": {
    partner: "Walmart Inc.", adjustmentNumber: "5530021", adjustmentDate: "2026-03-09", amount: "64.75", creditDebit: "D - Debit",
    invoice: "40166", order: "2938841107", invoiceDate: "2026-02-14", poDate: "2026-02-12", vendor: ["662210", "009"], department: "14", store: "3307",
    lines: [{ kind: "D", reason: "Allowance", total: "64.75" }],
  },
};

/** Every sample file, by name. The 40203 lines deliberately don't add up, to show a flagged total. */
export function sampleFiles(): { name: string; bytes: Uint8Array }[] {
  return [
    ...Object.entries(SAMPLE_812S).map(([name, d]) => ({ name: `${name}.pdf`, bytes: build812(d) })),
    { name: "northwind-810-invoice.pdf", bytes: build810() },
  ];
}
