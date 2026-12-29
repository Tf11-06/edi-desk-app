# Security

## Reporting a vulnerability

Please do not open a public issue for a security problem.

Use **Report a vulnerability** on the repository's Security tab (GitHub private vulnerability reporting). If that button is not there, open an issue titled "Security contact" with no details, and you will be given a private channel.

Include what you found, how to reproduce it, and what an attacker could do with it.

## Supported versions

Only the latest version on `main` receives fixes.

## Security model

What the code enforces today:

| Area | Control |
|---|---|
| Access | Workspace membership is checked on every request. Reads, exports and deletes are limited to that workspace |
| Uploads | At most 100 files, 10 MB each and 150 MB together. The declared size is checked before the body is read |
| Your documents | PDFs are read in memory and never written to disk or the database. The file name and the fields read from it are kept until you delete them |
| Requests | The app's own routes refuse a foreign `Origin`, and JSON bodies are size-capped and validated with Zod |
| Exports | CSV text cells that start like a formula are neutralized. Google Sheets rows are sent as raw values, so nothing in a PDF runs as a formula |
| Browser | No framing, no plugins, `nosniff`, a strict referrer policy, and HSTS behind TLS |
| Google | The `drive.file` scope only: the app reaches spreadsheets it created or that you picked |
| Local use | `pnpm dev` listens on localhost only and writes a random session secret on the first run |

## Known limitations

These are known, not oversights:

- **Email addresses aren't verified.** There is no mail server to set up. For a hosted copy, turn on `INVITE_ONLY`.
- **Sign-up is open by default.** Anyone who can reach a hosted copy can make an account unless `INVITE_ONLY=true`.
- **The content security policy doesn't restrict scripts.** It blocks framing, plugins and base-URL changes only.
- **The database isn't encrypted by the app.** Use disk encryption or your provider's setting.

## Dependencies

Automated dependency updates are switched off. Check for advisories with `pnpm audit --prod`. The manual CI workflow fails on a high-severity advisory in a production dependency.
