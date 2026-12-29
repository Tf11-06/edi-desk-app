import { z } from "zod";
import { toCsv, toSheets, toXlsx } from "@/lib/export/table";
import { readJson, rejectForeignOrigin } from "@/lib/server/request-guard";
import { selectionSchema } from "@/lib/server/selection";
import { getActor, workspace } from "@/lib/server/session";

export const runtime = "nodejs";

const body = z.object({
  format: z.enum(["xlsx", "csv"]),
  sheet: z.number().int().min(0).default(0),
  selection: selectionSchema,
});

export async function POST(request: Request) {
  const refused = rejectForeignOrigin(request);
  if (refused) return refused;
  const actor = await getActor();
  if (!actor) return Response.json({ error: "Sign in to export." }, { status: 401 });
  const json = await readJson(request);
  if ("error" in json) return json.error;
  const parsed = body.safeParse(json.body);
  if (!parsed.success) return Response.json({ error: "Invalid export request." }, { status: 400 });
  const { format, sheet, selection } = parsed.data;

  const sheets = toSheets(await workspace.forExport(actor.orgId, selection));
  if (sheets.length === 0) return Response.json({ error: "Nothing to export." }, { status: 400 });
  const stamp = new Date().toISOString().slice(0, 10);

  if (format === "csv") {
    const chosen = sheets[Math.min(sheet, sheets.length - 1)];
    const slug = chosen.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    return new Response(toCsv(chosen.table), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${slug}-${stamp}.csv"` },
    });
  }
  const bytes = await toXlsx(sheets);
  return new Response(bytes.buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="edi-export-${stamp}.xlsx"`,
    },
  });
}
