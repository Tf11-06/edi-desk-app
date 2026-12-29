# Product

<!-- impeccable:product-schema 1 -->

> Decisions and their reasons live in `docs/DECISIONS.md`. Facts marked *(inferred)* are unconfirmed.

## Platform

web

## Stack

Next.js 15 App Router, TypeScript, Tailwind v4, Postgres via Drizzle, Better Auth with workspaces. Chosen by Claude on the founder's "any tech stack" brief.

## Users

Accounts-receivable, deductions and operations staff at consumer-goods vendors that sell to big-box retailers (Home Depot, Walmart). They receive EDI documents as PDFs exported from a retailer or VAN portal, often in batches of dozens to hundreds, and must re-key them into a spreadsheet to reconcile deductions, match invoices to POs and dispute chargebacks. *(inferred)* They are spreadsheet-fluent, not technical, and work on a desktop at a desk.

EDI Desk is published as an open-source portfolio project that anyone can run locally. It was first built with a design partner, a small vendor processing Home Depot 812 credit/debit adjustments.

## Product Purpose

Turn a stack of EDI PDFs into clean, correct spreadsheet rows in seconds, so nobody re-types a document again. Success is a user dropping a month of PDFs and getting a workbook (or Google Sheet) they trust without checking each line.

## Positioning

Exact, verifiable extraction: every supported document type is read by rules proven against real documents, and every adjustment's lines must reconcile to its printed total. No AI runs in the product, so the same PDF always gives the same rows. No EDI translator, VAN contract or IT project needed; nothing to install. The source PDFs are never stored, only what was read from them.

## Operating Context

- Input: PDF exports of X12 transactions from retailer portals, one document per file, arriving in batches. Supported today: 812 credit/debit adjustments (Home Depot, Walmart). Planned, as samples arrive: 820, 810, 850, 856.
- Output: Excel workbook (one sheet per document type), CSV, or rows appended to each person's own Google spreadsheet.
- Used by small teams; a workspace is one company, with members.

## Capabilities and Constraints

- 812 parser: 478/478 real design-partner PDFs match the previous tool and reconcile to their printed amounts; also reads Walmart 812s.
- Other types (820, 810, 850, 856) get rule-based parsers once real samples exist; Claude only helps draft them during development. Unsupported types are rejected, and each rejection is logged by the form's title so the most-requested form is built next.
- Monthly document limits exist in the data model; there's no billing.
- Sign-up is open by default. `INVITE_ONLY=true` turns on invite-only access with a waitlist for a hosted copy. Workspace owners invite their own teammates.
- Google Sheets uses the drive.file scope: the app only touches the spreadsheet it creates. People connect Google, then pick an existing spreadsheet with Google's file picker or let the app create one. Whoever runs a copy uses their own Google Cloud project.
- Invoice numbers are shown as printed (v1's RM composite IDs dropped).

## Brand Commitments

Name: EDI Desk.

## Evidence on Hand

- 478 real 812 PDFs from the design partner (private, never committed or shown publicly).
- Made-up sample documents in `public/samples/`, safe to show anywhere.
- No testimonials, customer logos, benchmarks or case studies exist. Do not fabricate any.

## Product Principles

1. Correct before clever: a number in the output must equal the number on the PDF, and the product shows when it can't promise that.
2. Batch-first: the unit of work is a stack of documents, not one file.
3. The spreadsheet is the destination: rows must filter, pivot and append cleanly.
4. Zero setup: clone, `pnpm dev`, sign up, drop files, download. Integrations are optional.
5. Customer documents are sensitive: store the least possible.
