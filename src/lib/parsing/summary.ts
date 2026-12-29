import type { ParsedDocument } from "./types";

/** The few fields shown in lists and stored as columns. */
export function summarize(parsed: ParsedDocument) {
  switch (parsed.type) {
    case "812":
      return {
        kind: parsed.type,
        transactionSet: "812",
        documentNumber: parsed.adjustment.invoiceNumber || parsed.adjustment.adjustmentNumber,
        tradingPartner: parsed.adjustment.tradingPartner || null,
        amount: parsed.adjustment.amount,
      };
    default:
      return { kind: parsed.type, transactionSet: null, documentNumber: null, tradingPartner: null, amount: null };
  }
}
