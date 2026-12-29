# Contributing

Thanks for helping. This page is the short version. [docs/DECISIONS.md](docs/DECISIONS.md) explains why things are the way they are.

## Set up

```bash
git clone https://github.com/Tf11-06/edi-desk-app.git
cd edi-desk-app
pnpm install
pnpm dev
```

Open http://localhost:3417. You need Node 22.12 or newer (`.nvmrc` pins 22) and pnpm.

## Before you open a pull request

```bash
pnpm check   # lint, types and tests
pnpm build
```

Both must pass. CI doesn't run by itself. It can be started by hand from the Actions tab.

If you changed anything a person sees, look at it at 375px and 1280px wide and try it with the keyboard only.

## Rules that are easy to miss

- **Made-up data only.** No real company's documents, numbers or amounts anywhere, including tests and samples. `pnpm samples` regenerates the PDFs in `public/samples` from `src/samples/sample-documents.ts`.
- **Never guess.** A document the parser can't read is set aside with a reason. It never becomes a half-right row.
- **Totals are checked, not trusted.** A document whose lines don't add up is flagged with both numbers.
- **PDFs are never stored.** Only what was read from them is.
- **Every query is limited to one workspace.** Go through `src/lib/workspace/workspace.ts`.

## The private test suite

`src/lib/parsing/adjustment812.corpus.test.ts` runs the parser against a folder of real 812 PDFs named in `CORPUS_DIR`. Without that folder it shows as skipped, which is expected.

## Commits and pull requests

Semantic commits: `<type>(<scope>): <subject>`, for example `feat(export): add a summary sheet` or `fix(parsing): read two-line descriptions`. Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`.

One change per pull request. Update the docs that describe what you changed in the same pull request.
