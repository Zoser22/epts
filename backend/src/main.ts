/// <reference types="google-apps-script" />
/**
 * Apps Script entry points. build.mjs bundles this file and exposes these functions as globals:
 *   doPost, doGet          the web app
 *   setupSpreadsheet()     run once from the editor: creates the 9 sheets, default questions/settings and the pepper
 *   setupUsers()           run once from the editor: creates the teams and the 20 users from INITIAL_CODES
 */
import { DEFAULT_QUESTIONS } from '../../config/questions';
import { ROSTER, ROSTER_TEAMS } from '../../config/roster';
import { handleRequest } from './core/api';
import { hashSecret, normalizeCode, passwordFor } from './core/auth';
import type { Ctx } from './core/ports';
import { SCHEMA, TABLES } from './core/schema';
import { defaultSettingRows } from './core/settings';
import { gasPlatform } from './infra/gasPlatform';
import { SheetsStore } from './infra/sheetsStore';

function spreadsheet(): GoogleAppsScript.Spreadsheet.Spreadsheet {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Set the SPREADSHEET_ID script property, or bind this script to the spreadsheet.');
  return ss;
}

function json(o: unknown): GoogleAppsScript.Content.TextOutput {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

export function doPost(e: GoogleAppsScript.Events.DoPost): GoogleAppsScript.Content.TextOutput {
  let ctx: Ctx;
  try {
    ctx = { store: new SheetsStore(spreadsheet()), platform: gasPlatform() };
  } catch (err) {
    console.error(err);
    return json({ ok: false, error: { code: 'INTERNAL', message: 'The server is not configured yet' } });
  }
  return json(handleRequest(ctx, e?.postData?.contents ?? ''));
}

export function doGet(): GoogleAppsScript.Content.TextOutput {
  return json({ ok: true, data: { service: 'ZOSER Monthly Performance API', status: 'up' } });
}

export function setupSpreadsheet(): void {
  const ss = spreadsheet();
  for (const name of TABLES) {
    const { cols, numeric } = SCHEMA[name];
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, cols.length).setValues([[...cols]]).setFontWeight('bold').setBackground('#fde8dc');
      sh.setFrozenRows(1);
    }
    // Text columns stay text, so IDs, months and dates are never auto-converted.
    cols.forEach((c, i) => {
      if (!numeric.includes(c)) sh!.getRange(2, i + 1, Math.max(1, sh!.getMaxRows() - 1), 1).setNumberFormat('@');
    });
    // Warn-only protection: anyone editing by hand gets a warning.
    if (!sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) sh.protect().setWarningOnly(true).setDescription('Managed by the app. Edit through the site.');
  }
  const store = new SheetsStore(ss);
  if (!store.list('Questions').length) store.upsert('Questions', DEFAULT_QUESTIONS);
  if (!store.list('Settings').length) store.upsert('Settings', defaultSettingRows());
  const blank = ss.getSheetByName('Sheet1');
  if (blank && ss.getSheets().length > 1 && blank.getLastRow() === 0) ss.deleteSheet(blank);

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PEPPER')) props.setProperty('PEPPER', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
  console.log('Spreadsheet ready. Next: add the INITIAL_CODES script property, then run setupUsers().');
}

/**
 * Creates the teams and users from config/roster.ts. The 3-digit codes are NOT in the code: put them in the
 * script property INITIAL_CODES as JSON, e.g. {"EMP-001":"261","DM-01":"992"}. They are hashed here and the property is deleted.
 */
export function setupUsers(): void {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PEPPER')) throw new Error('Run setupSpreadsheet() first.');
  const raw = props.getProperty('INITIAL_CODES');
  if (!raw) throw new Error('Add the INITIAL_CODES script property first (see docs/apps-script-deployment.md).');
  const codes = JSON.parse(raw) as Record<string, string>;
  const used = new Set<string>();
  for (const p of ROSTER) {
    const c = codes[p.user_id];
    if (!/^\d{3}$/.test(c ?? '')) throw new Error(`INITIAL_CODES needs a 3-digit code for ${p.user_id}`);
    if (used.has(c)) throw new Error(`Code ${c} is used twice. Every person needs different digits.`);
    used.add(c);
  }
  const platform = gasPlatform();
  const store = new SheetsStore(spreadsheet());
  if (store.list('Users').length) throw new Error('The Users sheet already has people. Manage them from the site (Manager > People).');
  store.upsert('Teams', ROSTER_TEAMS.map((t) => ({ ...t, active_status: 'ACTIVE' as const })));
  store.upsert(
    'Users',
    ROSTER.map((p) => ({ ...p, code_hash: hashSecret(platform, normalizeCode(passwordFor(p.user_id, codes[p.user_id]))), active_status: 'ACTIVE' as const, locked: 'NO' as const, last_login: '' })),
  );
  props.deleteProperty('INITIAL_CODES');
  console.log(`Created ${ROSTER_TEAMS.length} teams and ${ROSTER.length} users. INITIAL_CODES was removed from script properties.`);
}
