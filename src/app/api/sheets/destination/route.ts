import { z } from "zod";
import { db, schema } from "@/db";
import { destinationFor, googleAccessToken, NOT_CONNECTED, saveDestination } from "@/lib/server/google";
import { readJson, rejectForeignOrigin } from "@/lib/server/request-guard";
import { getActor } from "@/lib/server/session";
import { describeSpreadsheet, GoogleSheetsError, SpreadsheetUnreachableError } from "@/lib/sheets/google-sheets";

const body = z.object({ spreadsheetId: z.string().regex(/^[A-Za-z0-9_-]{10,200}$/) });

/** Use a spreadsheet the person picked in Google's file picker. */
export async function POST(request: Request) {
  const refused = rejectForeignOrigin(request);
  if (refused) return refused;
  const actor = await getActor();
  if (!actor) return Response.json({ error: "Sign in first." }, { status: 401 });
  const json = await readJson(request, 10_000);
  if ("error" in json) return json.error;
  const parsed = body.safeParse(json.body);
  if (!parsed.success) return Response.json({ error: "That isn't a spreadsheet we can use." }, { status: 400 });

  const accessToken = await googleAccessToken(actor.userId);
  if (!accessToken) return Response.json(NOT_CONNECTED, { status: 409 });
  try {
    // Opening it with this person's token confirms the picker granted access.
    const sheet = await describeSpreadsheet({ accessToken, spreadsheetId: parsed.data.spreadsheetId });
    await saveDestination(actor, { spreadsheetId: sheet.spreadsheetId, spreadsheetUrl: sheet.spreadsheetUrl, spreadsheetTitle: sheet.title });
    return Response.json(sheet);
  } catch (err) {
    if (err instanceof SpreadsheetUnreachableError) return Response.json({ error: err.message }, { status: 409 });
    if (err instanceof GoogleSheetsError) return Response.json({ error: "Google didn't answer just now. Try again in a minute." }, { status: 502 });
    throw err;
  }
}

/** Forget the chosen spreadsheet; the next send starts a new one. */
export async function DELETE(request: Request) {
  const refused = rejectForeignOrigin(request);
  if (refused) return refused;
  const actor = await getActor();
  if (!actor) return Response.json({ error: "Sign in first." }, { status: 401 });
  await db.delete(schema.sheetDestination).where(destinationFor(actor));
  return Response.json({ ok: true });
}
