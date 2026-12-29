import { describe, expect, it } from "vitest";
import { makePdf } from "@/test/make-pdf";
import { sample812 } from "@/test/sample-812";
import { parseDocument } from "./parse-document";
import { checkTotals } from "./totals";

describe("reading a PDF", () => {
  it("reads an 812 adjustment and its lines", async () => {
    const doc = await parseDocument(sample812({ invoice: "9001", amount: "25.00", store: "1234" }));
    expect(doc.type).toBe("812");
    if (doc.type !== "812") return;
    expect(doc.adjustment).toMatchObject({ invoiceNumber: "9001", amount: 25.00, storeNumber: "1234", adjustmentDate: "2026-03-20" });
    expect(doc.adjustment.lines.map((l) => [l.kind, l.sku, l.quantity, l.unitPrice, l.itemTotal])).toEqual([
      ["credit", "", null, null, 5],
      ["debit", "1999000101", 12, 2.5, 30.00],
    ]);
    expect(checkTotals(doc).status).toBe("match");
  });

  it("does not guess at a document type it has no parser for", async () => {
    const doc = await parseDocument(makePdf(["INVOICE 810", "Total 120.00"]));
    expect(doc.type).toBe("unknown");
  });

  it.each([["$25.00"], ["25.00"], ["25.00-"], ["(25.00)"]])("reads the amount %s", async (printed) => {
    const doc = await parseDocument(sample812({ amount: printed }));
    expect(doc.type === "812" && Math.abs(doc.adjustment.amount ?? 0)).toBe(25.00);
  });

  it("keeps a line that sits close under the one before it", async () => {
    const extraRuns = [
      // 11pt under the previous line, closer than a wrapped reason cell
      { x: 157, y: 372, text: "06" }, { x: 292, y: 368, text: "D -" }, { x: 292, y: 376, text: "Debit" }, { x: 547, y: 372, text: "1.00" },
    ];
    const doc = await parseDocument(sample812({ amount: "26.00", extraRuns }));
    expect(doc.type === "812" && doc.adjustment.lines.map((l) => l.itemTotal)).toEqual([5, 30.00, 1]);
  });

  it("stops the table at a page footer", async () => {
    const doc = await parseDocument(sample812({ extraRuns: [{ x: 547, y: 385, text: "Page 1 of 1" }] }));
    expect(doc.type === "812" && doc.adjustment.lines.at(-1)?.itemTotal).toBe(30.00);
  });
});
