"use client";

import { useEffect, useRef, useState } from "react";

import type { StatementSample } from "./samples";

const money = (n: number) =>
  `${n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * An 812 set as a statement: its lines arrive, the net counts up, and a
 * reconciled total gets the accountant's double rule. A total that doesn't
 * match is flagged with both numbers instead.
 */
export function Statement({ sample, tone = "paper", autoPlay = true }: { sample: StatementSample; tone?: "paper" | "ink"; autoPlay?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const net = Math.round(sample.lines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
  const [shown, setShown] = useState(0);
  const matches = Math.abs(net - sample.printed) < 0.005;

  // Start when the statement scrolls into view (or at once when motion is reduced).
  useEffect(() => {
    const el = ref.current;
    if (!el || !autoPlay) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setPlaying(true);
        io.disconnect();
      }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [autoPlay, sample]);

  // Count the net up once the lines have arrived.
  useEffect(() => {
    if (!playing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(net);
      return;
    }
    const delay = 260 + sample.lines.length * 140;
    const duration = 700;
    let frame = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      setShown(net * (1 - Math.pow(1 - t, 4)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, net, sample.lines.length]);

  return (
    <div
      ref={ref}
      className={`statement statement-${tone} ${playing ? "is-playing" : ""} ${matches ? "is-match" : "is-flagged"}`}
      style={{ ["--n" as string]: sample.lines.length }}
      data-ui
    >
      <div className="statement-head">
        <span>Credit/Debit Adjustment</span>
        <span className="statement-set">812</span>
      </div>
      <dl className="statement-meta">
        <div><dt>Partner</dt><dd>{sample.partner}</dd></div>
        <div><dt>Invoice #</dt><dd>{sample.number}</dd></div>
        <div><dt>Adjustment date</dt><dd>{sample.date}</dd></div>
      </dl>
      <ol className="statement-lines">
        {sample.lines.map((l, i) => (
          <li key={i} style={{ ["--i" as string]: i }}>
            <span className="statement-reason">{l.reason}</span>
            <span className="statement-detail">{l.detail}</span>
            <span className="statement-amount">{money(l.amount)}</span>
          </li>
        ))}
      </ol>
      <div className="statement-net">
        <span>Lines net to</span>
        <span className="statement-amount">{money(playing ? shown : 0)}</span>
      </div>
      <div className="statement-printed">
        <span>Printed on the document</span>
        <span className="statement-amount">
          <span className="statement-total">{money(sample.printed)}</span>
        </span>
      </div>
      <p className="statement-verdict" aria-live="polite">
        {matches ? (
          <>
            <span className="statement-dot" aria-hidden="true" />
            Reconciled. Goes to your sheet as {sample.lines.length} rows.
          </>
        ) : (
          <>
            <span className="statement-dot" aria-hidden="true" />
            Flagged: lines are {money(Math.abs(net - sample.printed))} off the printed amount.
          </>
        )}
      </p>
    </div>
  );
}
