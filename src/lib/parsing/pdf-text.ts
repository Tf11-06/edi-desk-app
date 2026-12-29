import { getDocumentProxy } from "unpdf";

/** A run of text on a page, positioned from the top-left corner in PDF points. */
export type TextRun = { text: string; x: number; y: number; width: number };

export type PdfPages = { pageCount: number; firstPage: TextRun[] };

export class PdfUnreadableError extends Error {}

export async function readPdf(bytes: Uint8Array): Promise<PdfPages> {
  let pdf;
  try {
    pdf = await getDocumentProxy(bytes);
  } catch (err) {
    throw new PdfUnreadableError(err instanceof Error ? err.message : String(err));
  }
  const page = await pdf.getPage(1);
  const height = page.getViewport({ scale: 1 }).height;
  const content = await page.getTextContent();
  const firstPage: TextRun[] = [];
  for (const item of content.items) {
    if (!("str" in item) || !item.str.trim()) continue;
    firstPage.push({
      text: item.str.trim(),
      x: item.transform[4],
      y: height - item.transform[5],
      width: item.width,
    });
  }
  return { pageCount: pdf.numPages, firstPage };
}
