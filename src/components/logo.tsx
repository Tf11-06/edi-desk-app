/** Wordmark: the accountant's double rule with the signal dot that marks a reconciled total. */
export function Logo({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const ink = tone === "light" ? "#eef3ee" : "#0d2b25";
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true">
        <rect x="0" y="1" width="18" height="2" rx="1" fill={ink} />
        <rect x="0" y="7" width="18" height="2" rx="1" fill={ink} />
        <circle cx="23" cy="5" r="2.5" fill="#d9f45c" />
      </svg>
      <span className={`text-[17px] font-bold tracking-[-0.03em] ${tone === "light" ? "text-[#eef3ee]" : "text-spruce"}`}>EDI Desk</span>
    </span>
  );
}
