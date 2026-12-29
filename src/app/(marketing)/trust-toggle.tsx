"use client";

import { useState } from "react";
import { SAMPLES } from "./samples";
import { Statement } from "./statement";

/** Two sample documents side by side in time: one that adds up, one that doesn't. */
export function TrustToggle() {
  const [which, setWhich] = useState<"match" | "flagged">("flagged");
  return (
    <div className="trust-demo">
      <div className="seg" role="tablist" aria-label="Sample document">
        <button role="tab" aria-selected={which === "match"} onClick={() => setWhich("match")}>
          One that adds up
        </button>
        <button role="tab" aria-selected={which === "flagged"} onClick={() => setWhich("flagged")}>
          One that doesn&apos;t
        </button>
      </div>
      <Statement key={which} sample={SAMPLES[which]} tone="paper" />
    </div>
  );
}
