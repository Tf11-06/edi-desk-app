# Changelog

## 1.0.0 (2026-12-29)

The first public version.

- Reads EDI 812 credit/debit adjustments in the Home Depot and Walmart portal layouts, up to 100 PDFs at a time.
- Checks every document's lines against its printed total and shows the arithmetic.
- Exports to Excel, CSV and Google Sheets.
- Keeps a history per workspace and flags documents converted twice.
- Sets aside documents it can't read, with the reason.
- Runs from a fresh clone with `pnpm install` and `pnpm dev`: no keys, no database to install, and six made-up sample documents.
