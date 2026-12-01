# EPTS · Employee Performance Tracking System

A simple monthly performance tracker. Employees sign in with their Employee ID and a private access code, enter their actual numbers for a fixed set of KPIs, and see their achievement and history. The administrator sees the whole team, compares people and months, manages KPIs and employees, and exports reports.

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, shadcn/ui-style components, React Router, Recharts, Lucide icons (`web/`)
- **API:** one Google Apps Script web app (`backend/`), written in TypeScript and bundled to a single `Code.js`
- **Storage:** one Google Spreadsheet with four sheets: Employees, KPIs, Performance, Settings

> **Status:** feature-complete and tested against the local mock API (30 unit tests, 64 Playwright tests on desktop and phone). It is **not yet production-ready**: the live Google Sheets checks in `e2e/live.spec.ts` must pass against a real deployment first. See [the deployment guide](docs/apps-script-deployment.md).

## How it fits together

```
Browser (React app, holds only the API URL)
   │  POST { action, token, payload }  as text/plain
   ▼
Apps Script web app  ── checks: rate limit → session token → role and ownership → input → run (with a lock)
   │                 ├─ Script Properties: admin password hash, pepper
   │                 └─ CacheService: sessions, rate-limit counters
   ▼
Google Spreadsheet (shared with no one)
```

The business rules live in `backend/src/core/` as plain functions. The same code runs inside Apps Script (with the Sheets store) and in the local mock API (with an in-memory store), so tests exercise the real rules.

## Security in one page

- Every request is validated inside Apps Script. Hiding routes in the UI is a convenience only.
- Access codes and the admin password are stored only as salted, peppered, iterated SHA-256 hashes (`v1$iterations$salt$hash`). The pepper lives in Script Properties, not in the sheet.
- Employee actions take the employee ID from the server-side session and ignore any ID sent by the browser, so an employee can never read or change someone else's data.
- Sessions are random 256-bit tokens kept in `sessionStorage`, valid for 6 hours of inactivity, ended on logout, and cut off at once if the employee is deactivated.
- Rate limits: 5 failed logins per ID in 15 minutes locks that ID for 15 minutes; 60 failed logins per minute overall; 120 requests per minute per session. (Apps Script cannot see IP addresses, so limits are per ID and per session.)
- Writes run under `LockService` and upsert by a unique `report_id` (`EMPLOYEE|YYYY-MM|KPI`), so there are never duplicate reports.
- Text that a spreadsheet would treat as a formula is neutralised when written to Sheets and in CSV/Excel exports.
- Production builds add a strict Content Security Policy that only allows API calls to Google's script hosts.

## Run it locally (no Google account needed)

Requirements: Node.js 20 or newer.

```bash
npm run install:all          # installs root, backend and web dependencies
cp web/.env.example web/.env.local
npm --prefix backend run mock   # mock API on http://localhost:8787 (terminal 1)
npm --prefix web run dev        # app on http://localhost:5173 (terminal 2)
```

Demo accounts (mock API only, they never exist in a real deployment):

| Role | Sign in with |
| --- | --- |
| Admin | `admin` / `EptsDemo!2026` |
| Employee | `EMP-001` / `K7MQ-4TRX` (Sara Ali, has not submitted December) |
| Employee | `EMP-002` / `P3VW-8NHC` (Omar Hassan, has submitted) |

The mock starts in December 2026 with six months of history. Restarting it restores the demo data.

## The KPIs are placeholders

*Doctors Visited, Pharmacies Visited, New Accounts* and *Follow-up Visits* are **examples**. They exist only in the demo and the mock API (`backend/mock/seed.ts`). The real app starts with an empty KPI list, and nothing in the code depends on these names or on there being four KPIs.

When the real KPIs are agreed:

1. Sign in as admin and open **KPIs**.
2. Click **Add KPI** for each one: name, short description (shown to employees on the form), monthly target, and display order.
3. That's it. Every employee sees the new KPIs on their next visit. To retire a KPI later, set it to **Inactive**: it disappears from new reports and stays in history.

To change the examples in the demo, edit `DEMO_KPIS` in `backend/mock/seed.ts` and run `npm run build:demo`.

## Shareable demo

`npm run build:demo` produces `web/dist-demo/index.html`: one self-contained file that runs the real rules in the browser on sample data, with no server or Google account. Open it directly or host it anywhere. Data resets on reload, and exports are turned off.

## Tests

```bash
npm run test:unit            # backend rules: maths, auth, privacy, periods (Vitest)
npx playwright install chromium
npm run test:e2e             # 32 scenarios × desktop and phone = 64 tests, against the mock API
npm run test:live            # security checks against a real deployment (see the guide)
```

## Deploy

1. Follow [docs/apps-script-deployment.md](docs/apps-script-deployment.md) to create the spreadsheet and deploy the API.
2. Put the web app URL in `web/.env.production` as `VITE_API_URL=…/exec`, then `npm --prefix web run build`.
3. Host `web/dist/` on any static host (Netlify, Vercel, GitHub Pages, an internal server). Configure it to serve `index.html` for unknown paths, since the app uses client-side routing.

## Project layout

```
backend/   Apps Script API (src/core = rules, src/infra = Sheets and Apps Script services, mock/ = local API)
web/       React app (pages/, components/, api/client.ts, auth/)
e2e/       Playwright specs (live.spec.ts runs against a real deployment)
docs/      Deployment guide and sheet template
```

## Configuration you might change

| What | Where |
| --- | --- |
| Status thresholds (100% Achieved, 80% On track) | `backend/src/core/achievement.ts` → `THRESHOLDS` |
| Session length, lockout rules | `backend/src/core/auth.ts` → `SESSION_TTL_SECONDS`, `RATE` |
| Hash iterations for new codes | `backend/src/infra/gasPlatform.ts` → `GAS_HASH_ITERATIONS` |
| Colours and fonts | `web/src/index.css` |
