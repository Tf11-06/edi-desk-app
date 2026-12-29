import { describe, expect, it } from "vitest";
import { describeSpreadsheet, SpreadsheetUnreachableError, sendToGoogleSheets } from "./google-sheets";
import type { Sheet } from "../export/table";

// In-memory stand-in for the Google Sheets REST API: just enough to hold tabs and rows.
function fakeSheetsApi() {
  const books = new Map<string, Map<string, unknown[][]>>();
  const fetch = async (url: string, init?: RequestInit) => {
    const u = new URL(url);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200 });
    if (u.pathname === "/v4/spreadsheets" && init?.method === "POST") {
      const id = `book${books.size + 1}`;
      books.set(id, new Map(body.sheets.map((s: { properties: { title: string } }) => [s.properties.title, []])));
      return json({ spreadsheetId: id, spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${id}` });
    }
    const m = /^\/v4\/spreadsheets\/([^/:]+)(.*)$/.exec(u.pathname)!;
    const book = books.get(m[1]);
    if (!book) return new Response("{}", { status: 404 });
    if (m[2] === "" && (init?.method ?? "GET") === "GET") {
      return json({
        spreadsheetId: m[1],
        spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${m[1]}`,
        properties: { title: `Book ${m[1]}` },
        sheets: [...book.keys()].map((title) => ({ properties: { title } })),
      });
    }
    if (m[2] === ":batchUpdate") {
      for (const r of body.requests) book.set(r.addSheet.properties.title, []);
      return json({});
    }
    const append = /^\/values\/(.+):append$/.exec(decodeURIComponent(m[2]));
    if (append) {
      const tab = append[1].replace(/^'|'!A1$/g, "").replace(/''/g, "'");
      book.get(tab)!.push(...body.values);
      return json({});
    }
    return new Response("{}", { status: 400 });
  };
  return { books, fetch: fetch as typeof globalThis.fetch };
}

const adjustments: Sheet = { name: "812 Adjustments", table: { columns: ["File", "Amount"], rows: [["a.pdf", 1.5]] } };
const invoices: Sheet = { name: "810 Invoice", table: { columns: ["File", "Total"], rows: [["b.pdf", 9]] } };

describe("sending to Google Sheets", () => {
  it("creates a spreadsheet on first send, then appends only new rows to it", async () => {
    const api = fakeSheetsApi();
    const first = await sendToGoogleSheets({ accessToken: "t", title: "Acme EDI", sheets: [adjustments], fetch: api.fetch });
    expect(first.spreadsheetUrl).toContain(first.spreadsheetId);

    await sendToGoogleSheets({ accessToken: "t", title: "Acme EDI", spreadsheetId: first.spreadsheetId, sheets: [adjustments, invoices], fetch: api.fetch });

    const book = api.books.get(first.spreadsheetId)!;
    expect(book.get("812 Adjustments")).toEqual([["File", "Amount"], ["a.pdf", 1.5], ["a.pdf", 1.5]]);
    expect(book.get("810 Invoice")).toEqual([["File", "Total"], ["b.pdf", 9]]);
  });

  it("says so, rather than quietly starting another, when the chosen spreadsheet can't be reached", async () => {
    const api = fakeSheetsApi();
    await expect(
      sendToGoogleSheets({ accessToken: "t", title: "Acme EDI", spreadsheetId: "gone", sheets: [adjustments], fetch: api.fetch }),
    ).rejects.toThrow(SpreadsheetUnreachableError);
    expect(api.books.size).toBe(0);
  });

  it("adds its own tab, with a header row, to a spreadsheet someone picked", async () => {
    const api = fakeSheetsApi();
    const { spreadsheetId } = await sendToGoogleSheets({ accessToken: "t", title: "Their book", sheets: [invoices], fetch: api.fetch });

    await sendToGoogleSheets({ accessToken: "t", title: "ignored", spreadsheetId, sheets: [adjustments], fetch: api.fetch });

    expect(api.books.get(spreadsheetId)!.get("810 Invoice")).toEqual([["File", "Total"], ["b.pdf", 9]]);
    expect(api.books.get(spreadsheetId)!.get("812 Adjustments")).toEqual([["File", "Amount"], ["a.pdf", 1.5]]);
  });

  it("reads a picked spreadsheet's title and link, and refuses one it can't open", async () => {
    const api = fakeSheetsApi();
    const { spreadsheetId } = await sendToGoogleSheets({ accessToken: "t", title: "x", sheets: [adjustments], fetch: api.fetch });

    expect(await describeSpreadsheet({ accessToken: "t", spreadsheetId, fetch: api.fetch })).toEqual({
      spreadsheetId,
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
      title: `Book ${spreadsheetId}`,
    });
    await expect(describeSpreadsheet({ accessToken: "t", spreadsheetId: "nope", fetch: api.fetch })).rejects.toThrow(SpreadsheetUnreachableError);
  });
});
