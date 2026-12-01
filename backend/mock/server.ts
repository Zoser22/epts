/**
 * Local mock of the Apps Script web app. Runs the real request handler (src/core/api.ts)
 * against an in-memory store seeded with demo data. For development and Playwright only.
 *
 *   npm run mock            -> http://localhost:8787
 *   POST /                  -> same contract as the Apps Script web app
 *   POST /__reset           -> restore the seed data (test helper; mock only)
 */
import { createServer } from 'node:http';
import { handleRequest } from '../src/core/api';
import { hashSecret } from '../src/core/auth';
import { MemoryStore } from '../src/infra/memoryStore';
import { createNodePlatform } from './nodePlatform';
import { DEMO, buildSeed } from './seed';

const PORT = Number(process.env.MOCK_PORT || 8787);

const platform = createNodePlatform({ hashIterations: 200 });
// Set the pepper first, then hash the admin password with it.
platform.setSecrets({ pepper: 'mock-pepper', adminUsername: DEMO.admin.username, adminPasswordHash: '' });
platform.setSecrets({ pepper: 'mock-pepper', adminUsername: DEMO.admin.username, adminPasswordHash: hashSecret(platform, DEMO.admin.password) });
const seed = buildSeed(platform);
let store = new MemoryStore(seed);

const server = createServer((req, res) => {
  // The real Apps Script endpoint accepts text/plain "simple" requests; the mock mirrors that and allows any origin.
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return void res.writeHead(204).end();
  if (req.method === 'GET') return void res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true,"data":{"service":"EPTS mock API"}}');
  if (req.method !== 'POST') return void res.writeHead(405).end();

  let body = '';
  req.on('data', (c) => {
    body += c;
    if (body.length > 100_000) req.destroy();
  });
  req.on('end', () => {
    if (req.url === '/__reset') {
      store = new MemoryStore(seed);
      platform.cache.clear();
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ok":true}');
      return;
    }
    const out = handleRequest({ store, platform }, body);
    // Simulate a little of Apps Script's latency so loading states are visible in development.
    const delay = Number(process.env.MOCK_DELAY_MS ?? 150);
    setTimeout(() => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(out)), delay);
  });
});

server.listen(PORT, () => console.log(`EPTS mock API on http://localhost:${PORT}`));
