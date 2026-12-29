import Link from "next/link";
import { INVITE_ONLY } from "@/lib/server/access";
import { AUTHOR, REPO_URL } from "@/lib/site";
import { CopyCommands } from "./copy-commands";
import { SAMPLES } from "./samples";
import { Statement } from "./statement";
import { TrustToggle } from "./trust-toggle";
import { WaitlistForm } from "./waitlist-form";
import "./landing.css";

export const metadata = {
  title: { absolute: "EDI Desk: EDI deduction PDFs to Excel and Google Sheets" },
  description:
    "An open-source app that turns retailer 812 deduction PDFs into spreadsheet rows and checks every total against the page. Rule-based parsing, no AI at runtime, runs on your own machine.",
};

const ROW_FIELDS: [string, string][] = [
  ["Invoice #", "As printed, so you can search the retailer portal for it"],
  ["Adjustment date and reason", "Pricing error, credit, return, as coded on the form"],
  ["Every line item", "SKU, vendor part number, quantity, unit price, line total"],
  ["Store and vendor numbers", "Straight from the header, on every row"],
  ["The total, checked", "Netted from its lines and compared with the printed amount"],
];

// The same made-up documents as public/samples/.
const SHEET: string[][] = [
  ["40117", "2026-02-17", "9214", "24", "", "", "", "7.50"],
  ["40117", "2026-02-17", "9214", "01", "1004418823", "8", "0.25", "2.00"],
  ["40117", "2026-02-17", "9214", "06", "1004418861", "6", "9.50", "57.00"],
  ["40152", "2026-03-04", "0618", "06", "1004418823", "24", "4.85", "116.40"],
  ["40152", "2026-03-04", "0618", "06", "1004419002", "12", "8.00", "96.00"],
];

const HOOD: [string, string][] = [
  ["Parsing", "Each document type has a rule-based parser that reads text positions off the page, the way a person reads a fixed form. The 812 parser was proven against 478 real documents from a design partner: its values match the previous tool's, and every document's lines add up to its printed total."],
  ["No AI at runtime", "The app never calls a model, so the same PDF always gives the same rows and there's no per-document cost. Claude is used only as a development tool, to draft answer keys when a new document type is being added."],
  ["Stack", "Next.js 15 and React 19, TypeScript, Tailwind CSS 4, Postgres through Drizzle, and Better Auth with workspaces. Local development runs an embedded Postgres, so there's nothing to install beyond Node."],
  ["Data", "PDFs are read in memory and never stored; only what was read from them is kept, per workspace, until someone deletes it. Google Sheets access asks only for the drive.file scope."],
];

const FAQ: [string, string][] = [
  ["Is this a hosted service?", "No. It's an open-source app you run yourself. Clone it, run two commands, and it's on localhost with its own database."],
  ["Do I need real EDI documents to try it?", "No. The app ships with made-up sample documents, and a button on the Convert screen loads them for you."],
  ["Which documents does it read?", "812 credit/debit adjustments from Home Depot and Walmart portals. Anything else is set aside with a note, never guessed at."],
  ["Does it file disputes?", "No. It gets the data into rows. Disputes still happen in the retailer's portal, with every number already in front of you."],
];

export default function LandingPage() {
  return (
    <div className="lp">
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />

      {/* ── Cover ─────────────────────────────────────────────────────────── */}
      <header className="cover">
        <nav className="bar" aria-label="Main">
          <Link href="/" className="mark" aria-label="EDI Desk home">
            <span className="mark-rule" aria-hidden="true" />
            EDI Desk
          </Link>
          <div className="bar-links">
            <a href="#how">How it works</a>
            <a href="#hood">Under the hood</a>
            <a href={REPO_URL}>GitHub</a>
            <Link href="/sign-in">Sign in</Link>
            <Link href="/sign-up" className="bar-action">Open the app</Link>
          </div>
        </nav>

        <div className="cover-grid">
          <div className="cover-copy">
            <h1 className="cover-title">
              <span className="line"><span>Deductions in.</span></span>
              <span className="line"><span>Rows you can</span></span>
              <span className="line"><span>dispute out.</span></span>
            </h1>
            <p className="cover-sub rise" style={{ ["--d" as string]: "420ms" }}>
              EDI Desk turns the 812 deduction PDFs that Home Depot and Walmart send their vendors into Excel or Google Sheets rows, with the
              invoice number exactly as printed, every line item, and each total checked against the page it came from.
            </p>
            {INVITE_ONLY ? (
              // A hosted copy running invite-only takes waitlist sign-ups instead.
              <div className="rise" style={{ ["--d" as string]: "560ms" }}>
                <WaitlistForm compact />
              </div>
            ) : (
              <>
                <div className="cover-actions rise" style={{ ["--d" as string]: "560ms" }}>
                  <Link href="/sign-up" className="btn btn-signal">Try it with sample documents</Link>
                  <a href={REPO_URL} className="btn btn-quiet">
                    <GitHubMark />
                    Read the code
                  </a>
                </div>
                <p className="cover-note rise" style={{ ["--d" as string]: "640ms" }}>Open source. Runs on your own machine with its own database.</p>
              </>
            )}
          </div>
          <figure className="cover-figure rise" style={{ ["--d" as string]: "300ms" }}>
            <Statement sample={SAMPLES.match} tone="paper" />
            <figcaption className="note">A sample document. Every figure on this page is made up.</figcaption>
          </figure>
        </div>
      </header>

      {/* ── The problem ───────────────────────────────────────────────────── */}
      <section className="spread spread-problem" aria-labelledby="problem">
        <div className="spread-inner">
          <h2 id="problem" className="display">Every deduction nobody checks is money the vendor agreed to give back.</h2>
          <div className="spread-body">
            <p>
              Big retailers take deductions for shortages, pricing, damages and compliance fees, and each one reaches the vendor as a PDF.
              Someone opens it, retypes the invoice number and amounts into a spreadsheet, and hopes the totals match. Miss one, or let it sit
              past the dispute window, and the deduction stands.
            </p>
            <p className="lead">EDI Desk does the retyping, so the team spends its time on the deductions worth fighting.</p>
          </div>
        </div>
      </section>

      {/* ── How it works ──────────────────────────────────────────────────── */}
      <section id="how" className="spread" aria-labelledby="how-title">
        <div className="spread-inner">
          <h2 id="how-title" className="section-title">How it works</h2>
          <ol className="steps">
            <li>
              <span className="step-n" aria-hidden="true">1</span>
              <h3>Download the 812s</h3>
              <p>Pull the deduction PDFs from the retailer portal, one file or a whole month.</p>
            </li>
            <li>
              <span className="step-n" aria-hidden="true">2</span>
              <h3>Drop them in</h3>
              <p>Each PDF is read by rules built for that form, and its lines are added up against the printed total.</p>
            </li>
            <li>
              <span className="step-n" aria-hidden="true">3</span>
              <h3>Get the rows</h3>
              <p>Download an Excel workbook or CSV, or send the rows to a Google Sheet: one row per line item, invoice details on each.</p>
            </li>
          </ol>
        </div>
      </section>

      {/* ── Every row ─────────────────────────────────────────────────────── */}
      <section className="spread spread-rows" aria-labelledby="rows-title">
        <div className="spread-inner">
          <div className="rows-head">
            <h2 id="rows-title" className="section-title">What lands on every row</h2>
            <dl className="fields">
              {ROW_FIELDS.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="sheet-wrap" data-ui>
            <div className="sheet-tab">812 Adjustments</div>
            <div className="sheet-scroll">
              <table className="sheet">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Adj. date</th>
                    <th>Store #</th>
                    <th>Reason</th>
                    <th>SKU</th>
                    <th className="num">Qty</th>
                    <th className="num">Unit price</th>
                    <th className="num">Item total</th>
                  </tr>
                </thead>
                <tbody>
                  {SHEET.map((r, i) => (
                    <tr key={i}>
                      {r.map((c, j) => (
                        <td key={j} className={j >= 5 ? "num" : undefined}>{c}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="note">Rows from two of the bundled sample documents. The real workbook carries every column on the form, with filters on and the header frozen.</p>
          </div>
        </div>
      </section>

      {/* ── Trust ─────────────────────────────────────────────────────────── */}
      <section className="spread spread-dark" aria-labelledby="trust-title">
        <div className="spread-inner trust">
          <div className="trust-copy">
            <h2 id="trust-title" className="display">Read by rules, not guesses.</h2>
            <p>
              A total gets the accountant&apos;s double rule only when the document&apos;s own lines add up to it. When they don&apos;t, the
              document is flagged with both numbers, and nothing is filled in to make it fit.
            </p>
            <p>Anything that isn&apos;t a supported form is set aside and named, and logged so the most-requested type gets built next.</p>
          </div>
          <TrustToggle />
        </div>
      </section>

      {/* ── Under the hood ────────────────────────────────────────────────── */}
      <section id="hood" className="spread spread-rows" aria-labelledby="hood-title">
        <div className="spread-inner rows-head">
          <h2 id="hood-title" className="section-title">Under the hood</h2>
          <dl className="fields fields-stacked">
            {HOOD.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── What it reads ─────────────────────────────────────────────────── */}
      <section id="reads" className="spread" aria-labelledby="reads-title">
        <div className="spread-inner reads">
          <div>
            <h2 id="reads-title" className="section-title">What it reads</h2>
            <p className="reads-note">
              A new type is added by drafting answer keys from sample PDFs, writing its parser, and proving it against every sample before it
              ships.
            </p>
          </div>
          <table className="ledger">
            <tbody>
              <tr>
                <th scope="row">812 Credit/Debit Adjustment (deductions)</th>
                <td><span className="status status-live">Reads today</span></td>
              </tr>
              <tr>
                <th scope="row">820 Payment/Remittance Advice</th>
                <td><span className="status">Planned</span></td>
              </tr>
              <tr>
                <th scope="row">810 Invoice · 850 Purchase Order · 856 Ship Notice</th>
                <td><span className="status">Planned</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Questions ─────────────────────────────────────────────────────── */}
      <section id="questions" className="spread spread-tight" aria-labelledby="faq-title">
        <div className="spread-inner faq">
          <h2 id="faq-title" className="section-title">Questions</h2>
          <dl>
            {FAQ.map(([q, a]) => (
              <div key={q}>
                <dt>{q}</dt>
                <dd>{a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── Run it ────────────────────────────────────────────────────────── */}
      <section id="run" className="spread spread-dark spread-run" aria-labelledby="run-title">
        <div className="spread-inner run">
          <div>
            <h2 id="run-title" className="display">Run it yourself.</h2>
            <p>
              Needs Node 22.12 or newer and pnpm. The first run writes its own settings and starts an embedded Postgres, then the app is at
              localhost:3417. Sign up, then press <em>Convert the sample documents</em>.
            </p>
            <p>
              <a href={`${REPO_URL}#readme`} className="run-link">Setup notes, Google Sheets and tests are in the README</a>
            </p>
          </div>
          <CopyCommands lines={[`git clone ${REPO_URL}.git`, "cd edi-desk-app", "pnpm install", "pnpm dev"]} />
        </div>
      </section>

      <footer className="foot">
        <div className="foot-inner">
          <span className="mark mark-small">
            <span className="mark-rule" aria-hidden="true" />
            EDI Desk
          </span>
          <nav aria-label="Footer" className="foot-links">
            <a href="#how">How it works</a>
            <a href="#hood">Under the hood</a>
            <a href={REPO_URL}>GitHub</a>
            <Link href="/sign-in">Sign in</Link>
          </nav>
          <p className="foot-legal">
            A portfolio project by <a href={AUTHOR.url}>{AUTHOR.name}</a>, MIT licensed. Home Depot and Walmart are trademarks of their
            owners; EDI Desk isn&apos;t affiliated with or endorsed by either.
          </p>
        </div>
      </footer>
    </div>
  );
}

function GitHubMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
