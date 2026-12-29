// Development tool, never shipped: drafts the expected values for a new
// document type so a rule-based parser can be written and proven against them.
//
//   ANTHROPIC_API_KEY=... pnpm draft <folder of sample PDFs> [--out fixtures/private/drafts/<name>]
//
// For each PDF it writes <file>.json holding:
//   runs   every text run on page 1 with its position (what the parser will see)
//   draft  what Claude read from the document: type, header fields, lines
// Review the drafts by hand before treating them as the answer key.
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { readPdf } from "../../src/lib/parsing/pdf-text";

const Draft = z.object({
  transactionSet: z.string().describe('X12 transaction set number such as "820", "810", "850", "856", or "other"'),
  documentName: z.string().describe('Plain name such as "Remittance Advice" or "Invoice"'),
  tradingPartner: z.string().describe("The retailer that sent the document"),
  headerFields: z
    .array(z.object({ label: z.string().describe("The label exactly as printed"), value: z.string().describe("The value exactly as printed") }))
    .describe("Every label/value pair outside the line-item table, in reading order"),
  totalAmount: z.number().nullable().describe("The document's printed total, if it has one"),
  lineColumns: z.array(z.string()).describe("The line-item table's column headings, exactly as printed"),
  lines: z.array(z.array(z.string())).describe("One array per line item, values in the same order as lineColumns, exactly as printed"),
});

const INSTRUCTIONS = `This PDF is an EDI document exported from a retailer's portal. We are writing a rule-based parser for this layout and need an exact answer key.
Copy every value character for character as printed: keep leading zeros, punctuation and spacing inside values. Use empty strings for blank cells. Do not compute, normalise or guess anything that is not printed.`;

async function draft(client: Anthropic, pdf: Uint8Array) {
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: betaZodOutputFormat(Draft) },
    messages: [
      {
        role: "user",
        content: [
          { type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from(pdf).toString("base64") } },
          { type: "text", text: INSTRUCTIONS },
        ],
      },
    ],
  });
  if (response.stop_reason !== "end_turn" || !response.parsed_output) {
    throw new Error(`Claude could not read it (stop reason: ${response.stop_reason}).`);
  }
  return response.parsed_output;
}

async function main() {
  const [folder, ...rest] = process.argv.slice(2);
  if (!folder) {
    console.error("Usage: pnpm draft <folder of sample PDFs> [--out <dir>]");
    process.exit(1);
  }
  const outFlag = rest.indexOf("--out");
  const out = outFlag >= 0 ? rest[outFlag + 1] : path.join("fixtures/private/drafts", path.basename(folder));
  mkdirSync(out, { recursive: true });

  const client = new Anthropic();
  const files = readdirSync(folder).filter((f) => f.toLowerCase().endsWith(".pdf")).sort();
  const seen = new Map<string, number>();

  for (const file of files) {
    const bytes = new Uint8Array(readFileSync(path.join(folder, file)));
    try {
      const { firstPage, pageCount } = await readPdf(bytes);
      const result = await draft(client, bytes);
      const key = `${result.transactionSet} ${result.documentName} (${result.tradingPartner})`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
      writeFileSync(path.join(out, `${file}.json`), JSON.stringify({ file, pageCount, runs: firstPage, draft: result }, null, 1));
      console.log(`✓ ${file}  ${key}  ${result.lines.length} lines`);
    } catch (err) {
      console.log(`✗ ${file}  ${err instanceof Error ? err.message : err}`);
    }
  }

  console.log(`\n${files.length} files → ${out}`);
  for (const [key, n] of seen) console.log(`  ${n} × ${key}`);
}

main();
