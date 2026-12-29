/** A run of text placed on a US Letter page, measured from the top-left in points. */
export type PlacedText = { x: number; y: number; text: string };

/** Builds a one-page PDF with text at the given positions, for tests. */
export function makePdf(content: string[] | PlacedText[]): Uint8Array {
  const runs: PlacedText[] =
    typeof content[0] === "string"
      ? (content as string[]).map((text, i) => ({ x: 40, y: 42 + i * 14, text }))
      : (content as PlacedText[]);
  const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const stream = ["BT /F1 7 Tf"]
    .concat(runs.map((r) => `1 0 0 1 ${r.x} ${792 - r.y} Tm (${esc(r.text)}) Tj`))
    .concat("ET")
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}
