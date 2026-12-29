<h1 align="center">
  <img src="src/app/icon.svg" width="44" alt=""><br>
  EDI Desk
</h1>

<p align="center"><strong>Retailer deduction PDFs in, spreadsheet rows out, every total checked.</strong><br>
Reads the EDI 812 PDFs that retailers send their vendors and gives back Excel, CSV or Google Sheets rows.</p>

<p align="center">
  <a href="#run-it">Run it</a> ·
  <a href="#what-it-does">What it does</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#optional-setup">Optional setup</a> ·
  <a href="docs/DECISIONS.md">Decisions</a>
</p>

<p align="center"><img src="docs/images/convert.png" alt="The Convert screen after six sample documents: four totals agree, one is flagged and opened to show its lines and the difference, and an invoice is set aside."></p>

---

Vendors that sell to big retailers get their deductions as PDFs, and someone retypes each one into a spreadsheet. EDI Desk reads a whole batch at once. When a document's lines don't add up to the total printed on it, it says so and shows both numbers.

## Run it

You need [Node](https://nodejs.org) 22.12 or newer and [pnpm](https://pnpm.io/installation), on macOS or Linux (on Windows, use WSL).

```bash
git clone https://github.com/Tf11-06/edi-desk-app.git
cd edi-desk-app
pnpm install
pnpm dev
```

Open http://localhost:3417, create an account (it stays on your machine), name a workspace, and press **Convert the 6 sample documents**. There are no keys to get and no database to install: the first run writes `.env.local` with a random secret and starts an embedded Postgres in `.data/`.

The samples in [`public/samples`](public/samples) are made up. They include a total that deliberately doesn't add up and an invoice the app can't read, so you can see how both are handled.

## What it does

- Reads 812 credit/debit adjustments in the Home Depot and Walmart portal layouts, up to 100 PDFs at a time.
- Checks every total, and opens each document to show its lines and the arithmetic.
- Exports to Excel, CSV or Google Sheets, one row per line item.
- Keeps a history per workspace and flags documents converted twice.
- Sets aside any form it doesn't support instead of guessing at it.
- Never stores the PDFs, only what was read from them.

<table>
  <tr>
    <td width="50%"><img src="docs/images/landing.png" alt="The landing page: a deduction PDF next to the spreadsheet rows read from it."><br><sub><b>Landing page.</b> A deduction and the rows it becomes.</sub></td>
    <td width="50%"><img src="docs/images/history.png" alt="The History screen: converted documents with number, retailer, amount and whether the total agrees."><br><sub><b>History.</b> Everything converted in the workspace, ready to export again.</sub></td>
  </tr>
</table>

## How it works

1. `pdf-text.ts` pulls every piece of text off the page with its position.
2. `adjustment812.ts` finds labels, columns and rows from those positions. It's plain rules, with no AI, so the same PDF always gives the same rows.
3. `totals.ts` nets the debits and credits and compares the result with the printed amount.
4. `export/table.ts` flattens the documents into rows for Excel, CSV and Sheets.

The 812 parser was checked against 478 real documents from a design partner. Its values match the tool they used before, and every document's lines add up to its printed total. Those documents are private and aren't in this repo.

Built with Next.js 15, React 19, TypeScript, Tailwind CSS 4, Postgres with Drizzle, and Better Auth. The reasoning behind the main choices is in [docs/DECISIONS.md](docs/DECISIONS.md).

## Tests

```bash
pnpm check   # lint, types and tests
```

58 tests run on any machine, using generated PDFs and an in-memory Postgres. A further 478 run only where the private documents are available, so that suite shows as skipped.

## Optional setup

Settings live in `.env.local`; [`.env.example`](.env.example) explains each one.

- **Google Sheets:** follow [docs/google-setup.md](docs/google-setup.md). Excel and CSV work without it.
- **Invite-only sign-up:** set `INVITE_ONLY=true` and put your email in `ADMIN_EMAILS`, then run `pnpm invite you@example.com` while the app is running and open the link it prints.
- **Production:** set `DATABASE_URL`, `BETTER_AUTH_URL` and `BETTER_AUTH_SECRET`, apply migrations with `npx drizzle-kit migrate`, then `pnpm build && pnpm start`. Sign-up is open unless you turn on invite-only.

## Adding a document type

1. Collect sample PDFs of the new type in a folder.
2. Optionally, `pnpm draft <folder>` asks Claude to draft an answer key for each one (this needs an `ANTHROPIC_API_KEY`, and it sends those PDFs to the Claude API). Check the drafts by hand.
3. Write a parser in `src/lib/parsing/` and a test that proves it against every sample.
4. Add its type to `types.ts`, then handle it in `parse-document.ts`, `summary.ts`, `totals.ts`, `src/lib/export/table.ts` and the Convert screen.

## Contributing and security

[CONTRIBUTING.md](CONTRIBUTING.md) covers setup and the rules that are easy to miss. Report security problems privately, as [SECURITY.md](SECURITY.md) describes. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE). Home Depot and Walmart are trademarks of their owners. EDI Desk isn't affiliated with or endorsed by either.
