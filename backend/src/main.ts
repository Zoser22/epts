/// <reference types="google-apps-script" />
/**
 * Apps Script entry points. build.mjs bundles this file and exposes these functions as globals:
 *   doPost, doGet          the web app
 *   setupSpreadsheet()     run once from the editor: creates the 4 sheets and the pepper
 *   setupAdmin()           run once from the editor: hashes ADMIN_PASSWORD into ADMIN_PASSWORD_HASH
 */
import { handleRequest } from './core/api';
import { hashSecret } from './core/auth';
import type { Ctx } from './core/ports';
import { gasPlatform } from './infra/gasPlatform';
import { SHEETS, SheetsStore } from './infra/sheetsStore';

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
  return json({ ok: true, data: { service: 'EPTS API', status: 'up' } });
}

export function setupSpreadsheet(): void {
  const ss = spreadsheet();
  for (const [name, cols] of Object.entries(SHEETS)) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, cols.length).setValues([[...cols]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    // Text columns stay text, so IDs and dates are never auto-converted.
    const textCols = cols.map((c, i) => ({ c, i })).filter(({ c }) => !['target', 'actual', 'achievement_percentage', 'reporting_month', 'reporting_year', 'sort_order', 'current_reporting_month', 'current_reporting_year'].includes(c));
    for (const { i } of textCols) sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@');
    // Warn-only protection: anyone editing by hand gets a warning.
    if (!sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) sh.protect().setWarningOnly(true).setDescription('Managed by EPTS. Edit through the app.');
  }
  const settings = ss.getSheetByName('Settings')!;
  if (settings.getLastRow() < 2) {
    const now = new Date();
    settings.getRange(2, 1, 1, 3).setValues([[now.getMonth() + 1, now.getFullYear(), 'OPEN']]);
  }
  const blank = ss.getSheetByName('Sheet1');
  if (blank && ss.getSheets().length > 1 && blank.getLastRow() === 0) ss.deleteSheet(blank);

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PEPPER')) {
    const pepper = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty('PEPPER', pepper);
  }
  console.log('Spreadsheet ready. Next: set ADMIN_USERNAME and ADMIN_PASSWORD script properties, then run setupAdmin().');
}

export function setupAdmin(): void {
  const props = PropertiesService.getScriptProperties();
  const username = props.getProperty('ADMIN_USERNAME');
  const password = props.getProperty('ADMIN_PASSWORD');
  if (!props.getProperty('PEPPER')) throw new Error('Run setupSpreadsheet() first.');
  if (!username || !password) throw new Error('Set ADMIN_USERNAME and ADMIN_PASSWORD in Project Settings > Script properties first.');
  if (password.length < 10) throw new Error('Use an admin password of at least 10 characters.');
  props.setProperty('ADMIN_PASSWORD_HASH', hashSecret(gasPlatform(), password));
  props.deleteProperty('ADMIN_PASSWORD');
  console.log(`Admin "${username}" is set. The plaintext password was removed from script properties.`);
}
