# Design

## World

The annual report and the deductions clerk's ledger. Deep spruce fields, cool paper spreads, one typeface set large, figures on tabular numerals, and one signal colour.

- **Palette.** Spruce `#0d2b25` for the app rail, the landing page's dark fields and primary actions. Paper `#f5f6f2` (a cool white, never cream) for work areas. Signal lime `#d9f45c` is the one accent: it marks a figure that reconciles, the primary action on dark fields, and text selection. Amber `#8a4b00` on `#fbefdc` and red `#b42318` on `#fdecea` appear only as states.
- **Type.** Schibsted Grotesk for everything, as a report would set it; numbers use its tabular figures. Real code and terminal commands use the platform monospace.
- **Density.** Table-dense in the app. Rows about 40px, numbers right-aligned, nothing decorative between the person and their rows.
- **Signature.** The accountant's double rule: a reconciled total is underlined twice, with a small signal dot, and the rule draws in when the total first appears. A total that doesn't reconcile gets no rule and an amber note with the figure its lines add up to. The rule is the product's promise (the lines add up to the printed total) made visible.

## Surfaces

- **Landing page** (Persuade). Spruce cover with the headline and a live statement: an 812 whose lines arrive, net count up and total earns its double rule. This is the page's one authored motion. Paper spreads below for the problem, how it works, a spreadsheet sample, the trust demo, under the hood, and a dark "run it yourself" close with copyable commands.
- **App** (Operate). Spruce rail, paper work area, white tables with hairline borders. Convert, History, Settings. Results rows expand to show the line items and the arithmetic behind the total.
- **Sign-in and sign-up.** Form on paper, with the sample statement on a spruce panel beside it.

## Tokens

`src/app/globals.css` `@theme` for the app; `src/app/(marketing)/landing.css` `.lp` for the landing page.

## Rules

- Standard controls: buttons, inputs, tables with checkboxes, tabs. Buttons are pills.
- No cards as layout, no eyebrow labels, no gradient text, no progress rings, no metric tiles.
- Every number column uses `tabular-nums` and right alignment.
- The signal colour is never decoration. If nothing reconciled, there's no lime in the work area.
- Motion: one moment per surface, exponential ease-out, and everything readable with `prefers-reduced-motion`.
