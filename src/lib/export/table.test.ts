import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { toCsv, toTable, toXlsx } from "./table";
import type { Adjustment } from "../parsing/types";

const adjustment: Adjustment = {
  adjustmentNumber: "0", adjustmentDate: "2026-03-20", amount: 10.00,
  handling: "A - Off Invoice", creditDebit: "D - Debit",
  invoiceNumber: "9002", orderNumber: "1100000002", invoiceDate: "2026-02-06", poDate: "2026-02-03",
  vendorNumbers: ["000111222", "900001"], department: "28", storeNumber: "1234", returnedGoods: "", tradingPartner: "",
  lines: [
    { kind: "credit", sku: "", vendorPn: "", adjustmentReason: "24", sellersInvoice: "9002", creditDebit: "C - Credit", quantity: null, unit: "", unitPrice: null, itemTotal: 5 },
    { kind: "debit", sku: "199900", vendorPn: "900200", adjustmentReason: "01 - Pricing Error", sellersInvoice: "9002", creditDebit: "D - Debit", quantity: 10, unit: "EA", unitPrice: 1.5, itemTotal: 15 },
  ],
};
const doc = { fileName: "sample.pdf", parsed: { type: "812" as const, adjustment, pageCount: 1, warnings: [] } };

describe("812 adjustments as a spreadsheet table", () => {
  it("has one row per line with the adjustment header repeated", () => {
    const table = toTable([doc]);
    expect(table.rows).toHaveLength(2);
    const row = Object.fromEntries(table.columns.map((c, i) => [c, table.rows[1][i]]));
    expect(row).toMatchObject({
      "File": "sample.pdf", "Invoice #": "9002", "Order #": "1100000002", "Adjustment Date": "2026-03-20",
      "Total Amount": 10.00, "Store #": "1234", "Vendor #": "000111222 / 900001", "Dept #": "28",
      "SKU": "199900", "Vendor PN": "900200", "Adj Reason": "01 - Pricing Error", "Line C/D": "D - Debit",
      "QTY": 10, "Unit Price": 1.5, "Item Total": 15,
    });
  });

  it("keeps a header-only row for an adjustment with no lines", () => {
    const empty = { ...doc, parsed: { ...doc.parsed, adjustment: { ...adjustment, lines: [] } } };
    expect(toTable([empty]).rows).toHaveLength(1);
  });

  it("quotes CSV fields that contain commas or quotes", () => {
    const csv = toCsv({ columns: ["A", "B"], rows: [["x, y", 'say "hi"']] });
    expect(csv).toBe('A,B\r\n"x, y","say ""hi"""\r\n');
  });

  it("stops CSV cells from running as spreadsheet formulas", () => {
    const csv = toCsv({ columns: ["File", "Total"], rows: [["=HYPERLINK(\"x\")", -5]] });
    expect(csv).toBe('File,Total\r\n"\'=HYPERLINK(""x"")",-5\r\n');
  });

  it("writes an xlsx workbook with numbers stored as numbers", async () => {
    const bytes = await toXlsx([{ name: "Adjustments", table: toTable([doc]) }]);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes.buffer as ArrayBuffer);
    const sheet = wb.getWorksheet("Adjustments")!;
    expect(sheet.getRow(1).getCell(1).value).toBe("File");
    const amountCol = toTable([doc]).columns.indexOf("Total Amount") + 1;
    expect(sheet.getRow(2).getCell(amountCol).value).toBe(10.00);
  });
});

