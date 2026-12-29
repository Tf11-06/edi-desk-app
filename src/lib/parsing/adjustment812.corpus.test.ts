// Corpus test: every real 812 PDF from the design partner must parse to the
// same values the previous desktop tool extracted. The PDFs and that answer key
// are a client's documents and stay private, so this suite only runs where
// CORPUS_DIR is set and fixtures/private/v1-golden.json exists.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseDocument } from "./parse-document";
import { checkTotals } from "./totals";

const corpusDir = process.env.CORPUS_DIR;
const goldenPath = path.resolve(__dirname, "../../../fixtures/private/v1-golden.json");
const enabled = !!corpusDir && existsSync(goldenPath);

type V1Line = {
  sku?: string; vendor_pn?: string; adj_reason: string; sellers_inv: string;
  line_cd: string; qty?: number | null; unit_price?: number | null; item_total: number | string;
};
type V1Doc = {
  error?: string; adj_date: string; amount: number | string; handling: string;
  credit_debit: string; store: string; vendor_num: string; dept: string;
  credit_line: V1Line | null; debit_items: V1Line[];
};

const golden: Record<string, V1Doc> = enabled ? JSON.parse(readFileSync(goldenPath, "utf8")) : {};
const cases = Object.entries(golden).filter(([, d]) => !d.error);

describe.runIf(enabled)("812 parser matches v1 on the private corpus", () => {
  it.each(cases)("%s", async (rel, v1) => {
    const bytes = new Uint8Array(readFileSync(path.join(corpusDir!, rel)));
    const doc = await parseDocument(bytes);
    expect(doc.type).toBe("812");
    if (doc.type !== "812") return;
    const a = doc.adjustment;

    expect(a.adjustmentDate).toBe(v1.adj_date);
    expect(a.amount).toBe(v1.amount);
    expect(a.handling).toBe(v1.handling);
    // v1 lets the returned-goods value bleed into this field on RM exports
    // ("D - Debit RGA NO DISPUTE 0 CT"); the clean code is its prefix.
    expect(a.creditDebit).toMatch(/^[CD] - (Credit|Debit)$/);
    expect(v1.credit_debit.startsWith(a.creditDebit)).toBe(true);
    expect(a.storeNumber).toBe(v1.store);
    expect(a.vendorNumbers.join(" / ")).toBe(v1.vendor_num);
    expect(a.department).toBe(v1.dept);

    // v1 called the reason-24 row "the credit line" whatever its C/D code.
    const reason24 = a.lines.filter((l) => l.adjustmentReason === "24");
    const others = a.lines.filter((l) => l.adjustmentReason !== "24");
    expect(reason24.map((l) => [l.adjustmentReason, l.creditDebit, l.itemTotal]))
      .toEqual(v1.credit_line ? [[v1.credit_line.adj_reason, v1.credit_line.line_cd, v1.credit_line.item_total]] : []);
    // The adjustment amount is the net of its lines, in the header's direction; this check needs no v1.
    expect(checkTotals(doc).status).toBe("match");

    // v1 dropped lines with no SKU (Walmart 812s), so skip the line comparison there.
    if (v1.debit_items.length === 0 && !v1.credit_line) return;
    expect(others.map((l) => ({
      sku: l.sku, vendorPn: l.vendorPn, reason: l.adjustmentReason, cd: l.creditDebit,
      qty: l.quantity, unitPrice: l.unitPrice,
    }))).toEqual(v1.debit_items.map((d) => ({
      sku: d.sku, vendorPn: d.vendor_pn, reason: d.adj_reason, cd: d.line_cd,
      qty: d.qty, unitPrice: d.unit_price,
    })));
  });
});
