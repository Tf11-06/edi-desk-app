import { describe, expect, it } from "vitest";
import { checkTotals } from "./totals";
import type { ParsedDocument } from "./types";

const adj = (amount: number, lines: [kind: "credit" | "debit", total: number | null, qty?: number, price?: number][], header = "D - Debit", lineCd?: string): ParsedDocument => ({
  type: "812", pageCount: 1, warnings: [],
  adjustment: {
    adjustmentNumber: "", adjustmentDate: "", amount, handling: "", creditDebit: header, invoiceNumber: "1", orderNumber: "",
    invoiceDate: "", poDate: "", vendorNumbers: [], department: "", storeNumber: "", returnedGoods: "", tradingPartner: "",
    lines: lines.map(([kind, itemTotal, quantity = null, unitPrice = null]) => ({
      kind, itemTotal, quantity, unitPrice, sku: "", vendorPn: "", adjustmentReason: "", sellersInvoice: "", creditDebit: lineCd ?? (kind === "credit" ? "C - Credit" : "D - Debit"), unit: "",
    })),
  },
});

describe("checking that lines add up to the printed total", () => {
  it("nets debits against credits on an 812", () => {
    expect(checkTotals(adj(25.00, [["credit", 5], ["debit", 30.00]]))).toEqual({ status: "match", printed: 25.00, lines: 25.00 });
  });
  it("prices a line with no printed total from quantity times unit price", () => {
    expect(checkTotals(adj(30.00, [["debit", null, 12, 2.5]])).status).toBe("match");
  });
  it("flags a document whose lines don't add up", () => {
    expect(checkTotals(adj(40, [["debit", 30.00]]))).toEqual({ status: "mismatch", printed: 40, lines: 30.00 });
  });
  it("can't check a document with no lines or no total", () => {
    expect(checkTotals(adj(40, [])).status).toBe("unchecked");
  });
  it("follows the header's direction: a credit adjustment's lines net to a credit", async () => {
    expect(checkTotals(adj(20, [["credit", 25], ["debit", 5]], "C - Credit")).status).toBe("match");
  });
  it("flags lines that net the opposite way to the header", async () => {
    expect(checkTotals(adj(20, [["credit", 25], ["debit", 5]], "D - Debit")).status).toBe("mismatch");
  });
  it("can't check when a line doesn't say whether it's a credit or a debit", async () => {
    expect(checkTotals(adj(5, [["debit", 5]], "D - Debit", "")).status).toBe("unchecked");
  });
});
