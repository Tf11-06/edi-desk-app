"use client";

import Link from "next/link";
import { useState } from "react";

type Props = { compact?: boolean; id?: string };

/** The waitlist, in full (four fields) or compact (email and company, for the cover). */
export function WaitlistForm({ compact = false, id }: Props) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    setError("");
    const res = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form)),
    }).catch(() => null);
    if (res?.ok) return setState("done");
    setState("idle");
    setError(res ? ((await res.json().catch(() => ({}))).error ?? "That didn't go through. Try again.") : "That didn't go through. Check your connection and try again.");
  }

  if (state === "done") {
    return (
      <div className={`wl-done ${compact ? "wl-compact" : ""}`} role="status">
        <p className="wl-done-title">You&apos;re on the list.</p>
        <p>
          We&apos;ll email you when your invite is ready. Want to go sooner? Reply to that email with one of your 812s and we&apos;ll
          show you the rows it makes.
        </p>
      </div>
    );
  }

  return (
    <form id={id} className={`wl ${compact ? "wl-compact" : ""}`} onSubmit={onSubmit}>
      <div className="wl-fields">
        <label>
          <span>Work email</span>
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          <span>Company</span>
          <input name="company" autoComplete="organization" required />
        </label>
        {!compact && (
          <>
            <label>
              <span>Which retailers take deductions from you?</span>
              <input name="retailers" placeholder="Home Depot, Walmart…" />
            </label>
            <label>
              <span>About how many deduction documents a month?</span>
              <input name="monthlyVolume" inputMode="numeric" placeholder="e.g. 200" />
            </label>
          </>
        )}
        <label className="wl-hp" aria-hidden="true">
          <span>Website</span>
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {error && <p role="alert" className="wl-error">{error}</p>}
      <div className="wl-actions">
        <button className="btn btn-signal" disabled={state === "sending"}>
          {state === "sending" ? "Sending…" : "Join the waitlist"}
        </button>
        <p className="wl-note">
          {compact ? (
            "Invite-only while we onboard our first vendors."
          ) : (
            <>
              Already invited? <Link href="/sign-in">Sign in</Link>
            </>
          )}
        </p>
      </div>
    </form>
  );
}
