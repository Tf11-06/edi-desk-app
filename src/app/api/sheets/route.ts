import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { toSheets } from "@/lib/export/table";
import { destinationFor, googleAccessToken, NOT_CONNECTED, saveDestination } from "@/lib/server/google";
import { readJson, rejectForeignOrigin } from "@/lib/server/request-guard";
import { selectionSchema } from "@/lib/server/selection";
import { getActor, workspace } from "@/lib/server/session";
import { GoogleSheetsError, SpreadsheetUnreachableError, sendToGoogleSheets } from "@/lib/sheets/google-sheets";

export const runtime = "nodejs";

const body = z.object({ selection: selectionSchema });

/** Append the selected documents' rows to this person's chosen spreadsheet (or a new one). */
export async function POST(request: Request) {
  const refused = rejectForeignOrigin(request);
  if (refused) return refused;
  const actor = await getActor();
  if (!actor) return Response.json({ error: "Sign in to send to Google Sheets." }, { status: 401 });
  const json = await readJson(request);
  if ("error" in json) return json.error;
  const parsed = body.safeParse(json.body);
  if (!parsed.success) return Response.json({ error: "Invalid request." }, { status: 400 });

  const accessToken = await googleAccessToken(actor.userId);
  if (!accessToken) return Response.json(NOT_CONNECTED, { status: 409 });

  const files = await workspace.forExport(actor.orgId, parsed.data.selection);
  const sheets = toSheets(files);
  if (sheets.length === 0) return Response.json({ error: "Nothing to send." }, { status: 400 });

  const [dest] = await db.select().from(schema.sheetDestination).where(destinationFor(actor));
  const [org] = await db.select({ name: schema.organization.name }).from(schema.organization).where(eq(schema.organization.id, actor.orgId));
  const title = `${org?.name ?? "Workspace"} EDI documents`;

  try {
    const result = await sendToGoogleSheets({
      accessToken,
      title,
      spreadsheetId: dest?.spreadsheetId,
      sheets,
      onCreated: (created) => saveDestination(actor, { ...created, spreadsheetTitle: title }),
    });
    return Response.json({ ...result, documents: files.length });
  } catch (err) {
    if (err instanceof SpreadsheetUnreachableError) {
      return Response.json({ error: `${err.message} Choose it again in Settings, or start a new one.`, code: "sheet-unreachable" }, { status: 409 });
    }
    if (err instanceof GoogleSheetsError && err.status === 401) {
      return Response.json({ error: "Reconnect Google to keep sending.", code: "google-not-connected" }, { status: 409 });
    }
    if (err instanceof GoogleSheetsError) {
      return Response.json({ error: "Google Sheets didn't accept the rows just now. Try again in a minute." }, { status: 502 });
    }
    throw err;
  }
}
