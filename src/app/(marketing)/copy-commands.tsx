"use client";

import { useState } from "react";

/** A terminal block of setup commands with one copy button for all of them. */
export function CopyCommands({ lines }: { lines: string[] }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard can be blocked (an insecure origin, a denied permission); the text stays selectable.
    }
  }
  return (
    <div className="cmd" data-ui>
      <div className="cmd-head">
        <span>Terminal</span>
        <button type="button" onClick={copy} className="cmd-copy" aria-live="polite">
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="cmd-body">
        {lines.map((l) => (
          <code key={l}>
            <span className="cmd-prompt" aria-hidden="true">$ </span>
            {l}
          </code>
        ))}
      </pre>
    </div>
  );
}
