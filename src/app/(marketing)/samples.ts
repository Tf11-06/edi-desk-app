export type StatementLine = { reason: string; detail: string; amount: number };
export type StatementSample = {
  partner: string;
  number: string;
  date: string;
  printed: number;
  lines: StatementLine[];
};

// The same made-up documents as public/samples/ (see src/samples/sample-documents.ts).
export const SAMPLES: Record<"match" | "flagged", StatementSample> = {
  match: {
    partner: "Home Depot",
    number: "40117",
    date: "Feb 17, 2026",
    printed: 51.5,
    lines: [
      { reason: "24", detail: "Credit, invoice 40117", amount: -7.5 },
      { reason: "01", detail: "Pricing error · 8 EA @ 0.25", amount: 2 },
      { reason: "06", detail: "SKU 1004418861 · 6 EA @ 9.50", amount: 57 },
    ],
  },
  flagged: {
    partner: "Home Depot",
    number: "40203",
    date: "Mar 18, 2026",
    printed: 250,
    lines: [
      { reason: "24", detail: "Credit, invoice 40203", amount: -35 },
      { reason: "06", detail: "SKU 1004418861 · 40 EA @ 6.25", amount: 250 },
    ],
  },
};
