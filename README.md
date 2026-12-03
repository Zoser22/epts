# ZOSER Pharma Monthly Performance

Monthly performance tracker for ZOSER Pharma. Three roles sign in with a name or ID plus a password: **Employee** (14), **District Manager** (3) and **Manager** (3). Each employee answers 7 questions about the previous month; the site scores them, ranks teams, and shows dashboards and reports.

- **Frontend:** React, Vite, TypeScript, Tailwind, Radix UI, React Router, Recharts, Lucide (`web/`)
- **API:** one Google Apps Script web app (`backend/`), TypeScript bundled to `Code.js`
- **Storage:** one Google Spreadsheet with 9 sheets: Users, Teams, Questions, Periods, Submissions, Answers, Notes, AuditLog, Settings
- **Everything you may want to edit** is in `config/` (see [HOW-TO-EDIT.md](HOW-TO-EDIT.md), in Arabic).

> **Status:** feature-complete and tested against the local mock API (44 unit tests, 36 Playwright tests on desktop and phone). It is **not production-ready yet**: it has not been connected to the real Google Sheet, and `npm run test:live` (`e2e/live.spec.ts`) must pass against a real deployment first. See [the deployment guide](docs/apps-script-deployment.md).

## Rules in short
- Password = the person's ID + 3 unique digits (e.g. `EMP-261`), stored hashed with a secret pepper.
- Seven questions, three scoring types (ratio, capped at 100%, exact with a Defect warning). Frequency = A + B visits over the sum of targets.
- Overall = weighted average where each question counts at most 120% (the real % stays visible and the dashboard explains it). Achieved from 100%, On track from 80%.
- Month evaluated = previous month; first month is November 2026. Entry is open any time; after Submit only a Manager can reopen or edit, and every edit is audited.
- Scope: an Employee sees only themselves and their rank in the team. A District Manager sees their team; their own KPI is the team average. A Manager sees everyone.

## Security
- Every request is validated in Apps Script (session, role from `config/permissions.ts`, data scope, input); hiding routes in the UI is only a convenience.
- Passwords: salted, peppered, iterated SHA-256; pepper in Script Properties. Sessions: random 256-bit tokens, hashed in CacheService, 6h sliding.
- 5 wrong passwords per ID in 15 min lock it for 1 hour; 10 wrong in 6 hours lock the account until a Manager unlocks. Generic login errors. Out-of-scope people return NOT_FOUND so IDs cannot be probed.
- Writes run under `LockService`, upsert by key (no duplicates). Formula-like text is neutralised in Sheets and exports. Production builds add a strict CSP.

## Run locally (no Google account)
```bash
npm run install:all
cp web/.env.example web/.env.local
npm --prefix backend run mock   # terminal 1, API on :8787
npm --prefix web run dev        # terminal 2, app on :5173
```
Demo logins (fictional people, mock only; password = ID + 3 digits): `EMP-001 / EMP-214` (submitted), `EMP-013 / EMP-529` (not yet), `DM-01 / DM-593`, `MGR-01 / MGR-137`.

## Tests
```bash
npm run test:unit    # 44 backend tests
npm run test:e2e     # Playwright (set PW_CHROME_PATH if the browser is not installed)
npm run test:live    # against a real deployment, needs E2E_* variables
npm run build:demo   # single-file demo with fictional data
```
