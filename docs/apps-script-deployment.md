# Google Apps Script deployment guide

This takes about 20 minutes the first time. You need one Google account to own the spreadsheet and the script. Use a company account with 2-step verification turned on: whoever controls this account controls the data.

> Do this twice: first with a **test** spreadsheet to run the live security tests, then with the **real** one.

## 1. Build the script

```bash
npm --prefix backend install
npm --prefix backend run build      # creates backend/dist/Code.js and backend/dist/appsscript.json
```

## 2. Create the spreadsheet

1. In Google Drive, create a new blank spreadsheet, for example **EPTS Data**.
2. Copy its ID from the URL: `https://docs.google.com/spreadsheets/d/`**`THIS_PART`**`/edit`.
3. Do not share the spreadsheet with anyone. The app reads and writes it through the script; people never need direct access.

## 3. Create the Apps Script project

Choose one option.

**Option A: copy and paste (no tools needed)**

1. Go to [script.google.com](https://script.google.com) and click **New project**. Name it **EPTS API**.
2. Open **Project Settings** (gear icon) and tick **Show "appsscript.json" manifest file in editor**.
3. In the editor, open `appsscript.json` and replace its contents with `backend/dist/appsscript.json`.
4. Open `Code.gs`, delete everything, and paste the whole of `backend/dist/Code.js`. Save.

**Option B: clasp (command line)**

```bash
npx @google/clasp login
cd backend
npx @google/clasp create --type standalone --title "EPTS API" --rootDir dist
npm run push                          # builds and uploads dist/
```

`clasp create` writes `backend/.clasp.json`, which is git-ignored. Use `.clasp.json.example` as a reference.

## 4. Point the script at the spreadsheet

1. In the script editor, open **Project Settings → Script properties → Add script property**.
2. Add `SPREADSHEET_ID` with the ID from step 2. Save.

## 5. Create the sheets

1. In the editor, choose the function **setupSpreadsheet** in the toolbar and click **Run**.
2. Google asks you to authorise access to your spreadsheets. Review and allow it. (If you see "Google hasn't verified this app", click **Advanced → Go to EPTS API**. It is your own script.)
3. The log should say "Spreadsheet ready". The spreadsheet now has Employees, KPIs, Performance and Settings with headers, a Settings row set to this month and OPEN, and a secret `PEPPER` script property.

**Never change or delete `PEPPER`.** Every stored code depends on it; changing it means re-issuing all codes and all passwords.

## 6. Create the people

Passwords are the person's ID plus 3 unique digits (for example `EMP-261`). The digits are **not** in the code or the repository.

1. Add the script property `INITIAL_CODES` with JSON like `{"EMP-001":"261","EMP-002":"418","DM-01":"992"}`: one different 3-digit number for each person in `config/roster.ts` (14 employees, 3 DMs, 3 managers).
2. Run **setupUsers**. It hashes each password, fills the Teams and Users sheets and **deletes** `INITIAL_CODES`. Check that the property is gone.
3. Give each person their password privately. Later, a Manager can reset any password from the site (People > key icon), which shows a new one once.

## 7. Deploy the web app

1. Click **Deploy → New deployment**. Choose type **Web app**.
2. Description: `v1`. **Execute as: Me**. **Who has access: Anyone**.
3. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).

"Anyone" is required so the browser can call the script without a Google sign-in. It is safe because every action except `login` requires a valid session token, and the spreadsheet itself stays private.

Check it: opening the URL in a browser should show `{"ok":true,"data":{"service":"EPTS API","status":"up"}}`.

## 8. Run the live security tests (test deployment)

1. Sign in to the app as a Manager.
2. Run:

```bash
npx playwright install chromium
E2E_API_URL='https://script.google.com/macros/s/…/exec' \
E2E_MANAGER_ID='MGR-01' E2E_MANAGER_PASS='...' E2E_EMPLOYEE_ID='EMP-001' E2E_EMPLOYEE_PASS='...' \
npm run test:live
```

The suite creates two temporary employees, submits and updates a report, checks that one employee cannot read or change the other's data or use admin actions, checks token handling, rate limiting and formula neutralisation, then deactivates the test employees. All 7 tests must pass before you go live.

## 9. Connect the web app

```bash
echo "VITE_API_URL=https://script.google.com/macros/s/…/exec" > web/.env.production
npm --prefix web run build
```

Upload `web/dist/` to your static host and set it to serve `index.html` for all paths.

## 10. First-time setup in the app

1. Sign in as a Manager.
2. **KPIs:** add your KPIs and monthly targets.
3. **Employees:** add each employee. A code like `K7MQ-4TRX` appears once; give it to the employee privately. If it's lost, use **Reset access code**.
4. **Period:** confirm the current month is open. At month end, use **Close and start next month**.

## Updating the script later

1. Rebuild (`npm --prefix backend run build`) and paste or `npm run push` again.
2. **Deploy → Manage deployments →** edit the existing deployment → **Version: New version → Deploy**. Editing the existing deployment keeps the same URL, so the web app needs no change.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| "The server is not configured yet" | `SPREADSHEET_ID` missing or wrong, or `setupSpreadsheet` not run |
| Nobody can sign in | `setupUsers` not run, or `INITIAL_CODES` had different digits |
| "Cannot reach the server" in the app | Wrong `VITE_API_URL`, or the deployment access is not "Anyone" |
| Changes to the script have no effect | You saved but didn't publish a **new version** of the deployment |
| Login takes 2 to 3 seconds | Expected: hashing is deliberately slow. Lower `GAS_HASH_ITERATIONS` only if it's a real problem |
| "Too many failed attempts" | The ID is locked for 15 minutes after 5 wrong codes |

## Limits to know

- Apps Script allows about 30 simultaneous executions and 6 minutes per call; fine for teams up to a few hundred.
- Each request takes roughly 1 to 2 seconds. The app shows loading states.
- Sessions last 6 hours without activity (the CacheService maximum).
