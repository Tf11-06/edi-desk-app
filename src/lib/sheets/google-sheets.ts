import type { Sheet } from "../export/table";

const API = "https://sheets.googleapis.com/v4/spreadsheets";

export class GoogleSheetsError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** The chosen spreadsheet is gone, or this person's connection can't open it. */
export class SpreadsheetUnreachableError extends GoogleSheetsError {
  constructor(status: number) {
    super("That spreadsheet can't be reached. It may have been deleted, or picked with another Google account.", status);
  }
}

function caller(accessToken: string, fetch: typeof globalThis.fetch) {
  return async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(url, {
      ...init,
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json", ...init.headers },
    });
    if (!res.ok) throw new GoogleSheetsError(`Google Sheets request failed (${res.status}).`, res.status);
    return res.json() as Promise<T>;
  };
}

type Metadata = { spreadsheetId: string; spreadsheetUrl: string; properties: { title: string }; sheets: { properties: { title: string } }[] };

async function metadata(call: ReturnType<typeof caller>, spreadsheetId: string) {
  try {
    return await call<Metadata>(`${API}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`);
  } catch (err) {
    if (err instanceof GoogleSheetsError && (err.status === 403 || err.status === 404)) throw new SpreadsheetUnreachableError(err.status);
    throw err;
  }
}

/** Title and link of a spreadsheet someone picked, confirming their connection can open it. */
export async function describeSpreadsheet({ accessToken, spreadsheetId, fetch = globalThis.fetch }: { accessToken: string; spreadsheetId: string; fetch?: typeof globalThis.fetch }) {
  const m = await metadata(caller(accessToken, fetch), spreadsheetId);
  return { spreadsheetId: m.spreadsheetId, spreadsheetUrl: m.spreadsheetUrl, title: m.properties.title };
}

type Options = {
  accessToken: string;
  title: string;
  /** The spreadsheet this person picked or an earlier send created, if any. */
  spreadsheetId?: string | null;
  sheets: Sheet[];
  /** Called as soon as a new spreadsheet exists, so it's remembered even if appending then fails. */
  onCreated?: (created: { spreadsheetId: string; spreadsheetUrl: string }) => Promise<void>;
  fetch?: typeof globalThis.fetch;
};

/**
 * Append rows to the workspace's spreadsheet, one tab per sheet, creating the
 * spreadsheet or a tab (with its header row) the first time it's needed.
 */
export async function sendToGoogleSheets({ accessToken, title, spreadsheetId, sheets, onCreated, fetch = globalThis.fetch }: Options) {
  const call = caller(accessToken, fetch);

  let id = spreadsheetId ?? null;
  let url = id ? `https://docs.google.com/spreadsheets/d/${id}` : "";
  let existingTabs = new Set<string>();

  if (id) {
    // A spreadsheet that can't be reached is reported, not silently replaced: rows belong where the person chose.
    const book = await metadata(call, id);
    existingTabs = new Set(book.sheets.map((s) => s.properties.title));
  }

  if (!id) {
    const created = await call<{ spreadsheetId: string; spreadsheetUrl: string }>(API, {
      method: "POST",
      body: JSON.stringify({ properties: { title }, sheets: sheets.map((s) => ({ properties: { title: s.name } })) }),
    });
    id = created.spreadsheetId;
    url = created.spreadsheetUrl;
    await onCreated?.({ spreadsheetId: id, spreadsheetUrl: url });
  } else {
    const missing = sheets.filter((s) => !existingTabs.has(s.name));
    if (missing.length) {
      await call(`${API}/${id}:batchUpdate`, {
        method: "POST",
        body: JSON.stringify({ requests: missing.map((s) => ({ addSheet: { properties: { title: s.name } } })) }),
      });
    }
  }

  for (const { name, table } of sheets) {
    const values = existingTabs.has(name) ? table.rows : [table.columns, ...table.rows];
    const range = encodeURIComponent(`'${name.replace(/'/g, "''")}'!A1`);
    await call(`${API}/${id}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: "POST",
      body: JSON.stringify({ values }),
    });
  }

  return { spreadsheetId: id, spreadsheetUrl: url };
}
