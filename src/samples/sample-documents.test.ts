import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseDocument } from "@/lib/parsing/parse-document";
import { checkTotals } from "@/lib/parsing/totals";
import { SAMPLE_NAMES } from "./names";
import { sampleFiles } from "./sample-documents";

const expected: Record<string, { partner?: string; status: string; lines?: number }> = {
  "home-depot-812-40117.pdf": { partner: "Home Depot", status: "match", lines: 3 },
  "home-depot-812-40152.pdf": { partner: "Home Depot", status: "match", lines: 2 },
  "home-depot-812-40188.pdf": { partner: "Home Depot", status: "match", lines: 2 },
  "home-depot-812-40203.pdf": { partner: "Home Depot", status: "mismatch", lines: 2 },
  "walmart-812-5530021.pdf": { partner: "Walmart", status: "match", lines: 1 },
  "northwind-810-invoice.pdf": { status: "unsupported" },
};

describe("sample documents", () => {
  for (const { name, bytes } of sampleFiles()) {
    it(`reads ${name} as intended`, async () => {
      const want = expected[name];
      const parsed = await parseDocument(bytes);
      if (want.status === "unsupported") return expect(parsed.type).toBe("unknown");
      expect(parsed.type).toBe("812");
      if (parsed.type !== "812") return;
      expect(parsed.warnings).toEqual([]);
      expect(parsed.adjustment.tradingPartner).toBe(want.partner);
      expect(parsed.adjustment.lines).toHaveLength(want.lines!);
      expect(checkTotals(parsed).status).toBe(want.status);
    });
  }

  it("are all listed for the app's sample button", () => {
    expect(SAMPLE_NAMES).toEqual(sampleFiles().map((f) => f.name));
  });

  it("match the files committed in public/samples (run `pnpm samples` after changing them)", () => {
    for (const { name, bytes } of sampleFiles()) {
      const committed = readFileSync(path.join(process.cwd(), "public", "samples", name));
      expect(Buffer.from(bytes).equals(committed), name).toBe(true);
    }
  });
});
