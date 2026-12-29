export type AdjustmentLine = {
  kind: "credit" | "debit";
  sku: string;
  vendorPn: string;
  adjustmentReason: string;
  sellersInvoice: string;
  creditDebit: string;
  quantity: number | null;
  unit: string;
  unitPrice: number | null;
  itemTotal: number | null;
};

/** EDI 812 Credit/Debit Adjustment (seen from Home Depot and Walmart). */
export type Adjustment = {
  adjustmentNumber: string;
  adjustmentDate: string;
  amount: number | null;
  handling: string;
  creditDebit: string;
  invoiceNumber: string;
  orderNumber: string;
  invoiceDate: string;
  poDate: string;
  vendorNumbers: string[];
  department: string;
  storeNumber: string;
  returnedGoods: string;
  /** Retailer named on the document, when it names one. */
  tradingPartner: string;
  lines: AdjustmentLine[];
};

export type ParsedDocument =
  | { type: "812"; adjustment: Adjustment; pageCount: number; warnings: string[] }
  | { type: "unknown"; pageCount: number; text: string; warnings: string[] };
