"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, FieldError } from "@/components/ui";

type Destination = { title: string | null; url: string } | null;

// Just enough of Google's Picker API for choosing one spreadsheet.
type PickerResult = { action: string; docs?: { id: string }[] };
type PickerNamespace = {
  Action: { PICKED: string };
  ViewId: { SPREADSHEETS: string };
  DocsView: new (viewId: string) => { setMode(mode: string): unknown };
  DocsViewMode: { LIST: string };
  PickerBuilder: new () => PickerBuilder;
};
type PickerBuilder = {
  addView(view: unknown): PickerBuilder;
  setOAuthToken(token: string): PickerBuilder;
  setDeveloperKey(key: string): PickerBuilder;
  setAppId(id: string): PickerBuilder;
  setTitle(title: string): PickerBuilder;
  setCallback(cb: (r: PickerResult) => void): PickerBuilder;
  build(): { setVisible(v: boolean): void };
};
declare global {
  interface Window {
    gapi?: { load(name: string, cb: () => void): void };
    google?: { picker: PickerNamespace };
  }
}

function loadPicker(): Promise<PickerNamespace> {
  return new Promise((resolve, reject) => {
    const ready = () => window.gapi!.load("picker", () => resolve(window.google!.picker));
    if (window.gapi) return ready();
    const script = Object.assign(document.createElement("script"), { src: "https://apis.google.com/js/api.js", async: true });
    script.onload = ready;
    script.onerror = () => reject(new Error("Google's file picker didn't load. Check your connection."));
    document.head.append(script);
  });
}

/**
 * Where Send to Sheets puts rows: a spreadsheet the person picks with Google's
 * own file picker (which is what grants the app access to it under drive.file),
 * or a new one the app creates on the first send.
 */
export function SheetDestination({ destination }: { destination: Destination }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
  const appId = process.env.NEXT_PUBLIC_GOOGLE_APP_ID;

  async function choose() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/google/token");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Couldn't reach Google.");
      const picker = await loadPicker();
      const view = new picker.DocsView(picker.ViewId.SPREADSHEETS);
      view.setMode(picker.DocsViewMode.LIST);
      new picker.PickerBuilder()
        .addView(view)
        .setOAuthToken(json.accessToken)
        .setDeveloperKey(apiKey!)
        .setAppId(appId!)
        .setTitle("Choose the spreadsheet for your rows")
        .setCallback(async (r) => {
          if (r.action !== picker.Action.PICKED || !r.docs?.[0]) return;
          const save = await fetch("/api/sheets/destination", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ spreadsheetId: r.docs[0].id }),
          });
          const saved = await save.json().catch(() => ({}));
          if (!save.ok) setError(saved.error ?? "Couldn't use that spreadsheet.");
          router.refresh();
        })
        .build()
        .setVisible(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open Google's file picker.");
    } finally {
      setBusy(false);
    }
  }

  async function startNew() {
    setBusy(true);
    setError("");
    const res = await fetch("/api/sheets/destination", { method: "DELETE" }).catch(() => null);
    if (!res?.ok) setError("Couldn't change that just now. Try again.");
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="mt-3 rounded-lg border border-line bg-white px-4 py-3.5 text-sm">
      <p>
        {destination ? (
          <>
            Rows go to{" "}
            <a href={destination.url} target="_blank" rel="noreferrer" className="font-medium text-spruce underline underline-offset-4">
              {destination.title ?? "your spreadsheet"}
            </a>
            , in a tab per document type.
          </>
        ) : (
          "Rows go to a new spreadsheet in your Drive, created the first time you send."
        )}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {apiKey && appId && (
          <Button disabled={busy} onClick={choose}>
            {destination ? "Choose a different spreadsheet" : "Choose an existing spreadsheet"}
          </Button>
        )}
        {destination && (
          <Button variant="ghost" disabled={busy} onClick={startNew}>
            Start a new spreadsheet instead
          </Button>
        )}
      </div>
      <div className="mt-2">
        <FieldError>{error}</FieldError>
      </div>
    </div>
  );
}
