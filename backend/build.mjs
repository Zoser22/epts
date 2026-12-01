// Bundles src/main.ts into dist/Code.js for Apps Script, which needs top-level function declarations.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'EPTS',
  target: 'es2019',
  outfile: 'dist/Code.js',
  footer: {
    js: [
      'function doPost(e) { return EPTS.doPost(e); }',
      'function doGet(e) { return EPTS.doGet(e); }',
      'function setupSpreadsheet() { return EPTS.setupSpreadsheet(); }',
      'function setupAdmin() { return EPTS.setupAdmin(); }',
    ].join('\n'),
  },
});
copyFileSync('appsscript.json', 'dist/appsscript.json');
console.log('Built dist/Code.js');
