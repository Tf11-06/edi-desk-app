"use client";

import { FileSpreadsheet, FileText, Sheet } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui";

type Notice = { tone: "ok" | "error"; text: string; href?: string };
export type Selection = { ids: string[] } | { all: true; transactionSet?: string };

async function errorFrom(res: Response, fallback: string) {
  const json = await res.json().catch(() => null);
  return (json && typeof json.error === "string" && json.error) || fallback;
}

export function ExportActions({ selection, count, googleEnabled }: { selection: Selection; count: number; googleEnabled: boolean }) {
  const [busy, setBusy] = useState<"xlsx" | "csv" | "sheets" | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const none = count === 0;

  async function download(format: "xlsx" | "csv") {
    setBusy(format);
    setNotice(null);
    try {
      const res = await fetch("/api/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ format, selection }) });
      if (!res.ok) throw new Error(await errorFrom(res, "Export failed."));
      const url = URL.createObjectURL(await res.blob());
      const name = /filename="(.+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? `export.${format}`;
      Object.assign(document.createElement("a"), { href: url, download: name }).click();
      // Some browsers start the download after click() returns; revoking at once can cancel it.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      setNotice({ tone: "error", text: e instanceof Error ? e.message : "Export failed." });
    } finally {
      setBusy(null);
    }
  }

  async function sendToSheets() {
    setBusy("sheets");
    setNotice(null);
    try {
      const res = await fetch("/api/sheets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ selection }) });
      const json = await res.json().catch(() => ({}));
      if (json.code === "google-not-connected") {
        setNotice({ tone: "error", text: "Connect Google in Settings to send rows to Sheets.", href: "/app/settings" });
      } else if (!res.ok) {
        throw new Error(json.error ?? "Couldn't reach Google Sheets.");
      } else {
        const n: number = json.documents ?? 0;
        setNotice({ tone: "ok", text: `Added ${n.toLocaleString()} ${n === 1 ? "document" : "documents"} to your spreadsheet.`, href: json.spreadsheetUrl });
      }
    } catch (e) {
      setNotice({ tone: "error", text: e instanceof Error ? e.message : "Couldn't reach Google Sheets." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="primary" disabled={none || busy !== null} onClick={() => download("xlsx")}>
          <FileSpreadsheet aria-hidden="true" />
          {busy === "xlsx" ? "Preparing…" : "Download Excel"}
        </Button>
        <Button disabled={none || busy !== null} onClick={() => download("csv")}>
          <FileText aria-hidden="true" />
          CSV
        </Button>
        {googleEnabled && (
          <Button disabled={none || busy !== null} onClick={sendToSheets}>
            <Sheet aria-hidden="true" />
            {busy === "sheets" ? "Sending…" : "Send to Sheets"}
          </Button>
        )}
      </div>
      {notice && (
        <p role="status" className={`text-sm ${notice.tone === "error" ? "text-danger" : "text-spruce"}`}>
          {notice.text}{" "}
          {notice.href && (
            <a href={notice.href} target={notice.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="font-medium underline underline-offset-4">
              {notice.href.startsWith("http") ? "Open spreadsheet" : "Go to Settings"}
            </a>
          )}
        </p>
      )}
    </div>
  );
}
