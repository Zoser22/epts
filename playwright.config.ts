import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests. By default they run against the local mock API (the real request handler
 * with in-memory data). Set E2E_API_URL to an Apps Script /exec URL to run the API-level
 * privacy and security checks against a real deployment (see docs/apps-script-deployment.md).
 */
const MOCK_PORT = 8787
const WEB_PORT = 5173
const LIVE = !!process.env.E2E_API_URL
// API-level tests read E2E_API_URL in e2e/fixtures.ts

export default defineConfig({
  testDir: './e2e',
  // With E2E_API_URL set, only the live API checks run (no local servers).
  ...(LIVE ? { testMatch: 'live.spec.ts' } : { testIgnore: 'live.spec.ts' }),
  fullyParallel: false,
  workers: 1, // tests share one mock data set, reset before each test
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    ...(process.env.PW_CHROME_PATH ? { launchOptions: { executablePath: process.env.PW_CHROME_PATH } } : {}),
  },
  projects: LIVE ? [{ name: 'live' }] : [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: LIVE ? [] : [
    {
      command: 'npm run mock',
      cwd: 'backend',
      url: `http://localhost:${MOCK_PORT}`,
      env: { MOCK_DELAY_MS: '0', MOCK_PORT: String(MOCK_PORT) },
      reuseExistingServer: !process.env.CI,
      ignoreHTTPSErrors: true,
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      cwd: 'web',
      url: `http://localhost:${WEB_PORT}`,
      env: { VITE_API_URL: `http://localhost:${MOCK_PORT}` },
      reuseExistingServer: !process.env.CI,
    },
  ],
})
