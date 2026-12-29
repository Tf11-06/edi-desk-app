import { makePdf, type PlacedText } from "./make-pdf";

/**
 * A synthetic Home Depot-style 812 laid out like the real portal export,
 * with made-up values. Safe to commit, unlike real client documents.
 */
export function sample812({
  invoice = "9001",
  amount = "25.00",
  store = "1234",
  creditDebit = "D - Debit",
  extraRuns = [] as PlacedText[],
} = {}): Uint8Array {
  const runs: PlacedText[] = [
    { x: 39, y: 70, text: "Credit/Debit Adjustment" },
    { x: 39, y: 98, text: "812" },
    { x: 39, y: 118, text: "ADJUSTMENT NUMBER:" }, { x: 173, y: 118, text: "0" },
    { x: 39, y: 128, text: "AMOUNT:" }, { x: 173, y: 128, text: amount },
    { x: 39, y: 138, text: "HANDLING:" }, { x: 173, y: 138, text: "A - Off Invoice" },
    { x: 39, y: 148, text: "CREDIT DEBIT:" }, { x: 173, y: 148, text: creditDebit },
    { x: 39, y: 159, text: "INVOICE NUMBER / ORDER NUMBER:" }, { x: 173, y: 159, text: `${invoice} / 1100000001` },
    { x: 39, y: 169, text: "INVOICE DATE / PO DATE:" }, { x: 173, y: 169, text: "2026-02-06 / 2026-02-03" },
    { x: 315, y: 65, text: "ADJUSTMENT DATE:" }, { x: 315, y: 73, text: "2026-03-20" },
    { x: 315, y: 107, text: "VENDOR NUMBER:" }, { x: 315, y: 116, text: "000111222" }, { x: 315, y: 124, text: "900001" },
    { x: 430, y: 111, text: "DEPARTMENT NUMBER:" }, { x: 430, y: 120, text: "28" },
    { x: 315, y: 146, text: "RETURNED GOODS:" },
    { x: 57, y: 297, text: "SKU" }, { x: 101, y: 293, text: "VENDOR" }, { x: 131, y: 293, text: "UPC" },
    { x: 157, y: 293, text: "ADJUSTMENT" }, { x: 208, y: 289, text: "DESCRIPTION" }, { x: 248, y: 293, text: "SELLERS" },
    { x: 292, y: 293, text: "CREDIT" }, { x: 327, y: 297, text: "QTY" }, { x: 434, y: 293, text: "UNIT PRICE" },
    { x: 516, y: 285, text: "UNIT" }, { x: 547, y: 293, text: "ITEM" },
    // credit line
    { x: 157, y: 330, text: "24" }, { x: 248, y: 330, text: invoice }, { x: 292, y: 325, text: "C -" },
    { x: 292, y: 335, text: "Credit" }, { x: 547, y: 330, text: "5.00" },
    // debit line
    { x: 57, y: 356, text: "19990001" }, { x: 57, y: 365, text: "01" }, { x: 101, y: 356, text: "90010" },
    { x: 101, y: 365, text: "0" }, { x: 157, y: 361, text: "06" }, { x: 248, y: 361, text: invoice },
    { x: 292, y: 356, text: "D -" }, { x: 292, y: 365, text: "Debit" },
    { x: 327, y: 351, text: "CREDIT DEBIT QTY:" }, { x: 397, y: 351, text: "12 EA -" }, { x: 327, y: 361, text: "Each" },
    { x: 434, y: 351, text: "UCP - Unit Cost Price:" }, { x: 505, y: 351, text: "2" }, { x: 434, y: 361, text: ".50" },
    { x: 547, y: 361, text: "30.00" },
    { x: 38, y: 391, text: "ALLOWANCE AND CHARGES INFORMATION:" },
    { x: 38, y: 435, text: `ST - StoreNumber: ${store}` },
  ];
  return makePdf([...runs, ...extraRuns]);
}
