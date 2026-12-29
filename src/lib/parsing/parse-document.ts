import { readPdf } from "./pdf-text";
import { is812, parse812 } from "./adjustment812";
import type { ParsedDocument } from "./types";

/**
 * Read a PDF and return its structured contents. Every supported document type
 * has its own rule-based parser; anything else comes back as "unknown" with its
 * text rather than being guessed at.
 */
export async function parseDocument(bytes: Uint8Array): Promise<ParsedDocument> {
  const { pageCount, firstPage } = await readPdf(bytes);
  const warnings = pageCount > 1 ? [`This PDF has ${pageCount} pages; only page 1 was read.`] : [];
  if (is812(firstPage)) {
    const { adjustment, warnings: w } = parse812(firstPage);
    return { type: "812", adjustment, pageCount, warnings: [...warnings, ...w] };
  }
  return { type: "unknown", pageCount, text: firstPage.map((r) => r.text).join("\n"), warnings };
}
