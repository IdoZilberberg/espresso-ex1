import os from 'node:os';
import path from 'node:path';

import { defineConfig, devices } from '@playwright/test';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const E2E_API_PORT = 3100;
const E2E_WEB_PORT = 5174;
const SERVER_START_TIMEOUT_MS = 120_000;
const E2E_DATABASE_URL = `file:${path.join(os.tmpdir(), `trial-issues-e2e-${Date.now()}.db`)}`;

export default defineConfig({
  testDir: '.',
  testMatch: '*.e2e.ts',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${E2E_WEB_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npx prisma migrate deploy && npm run generate && npm run compile && npm start',
      cwd: ROOT_DIR,
      url: `http://localhost:${E2E_API_PORT}/api/health`,
      env: { DATABASE_URL: E2E_DATABASE_URL, PORT: String(E2E_API_PORT), NODE_ENV: 'test' },
      timeout: SERVER_START_TIMEOUT_MS,
      reuseExistingServer: false,
    },
    {
      command: `npx vite frontend --configLoader native --port ${E2E_WEB_PORT} --strictPort --bypass-lock`,
      cwd: ROOT_DIR,
      url: `http://localhost:${E2E_WEB_PORT}`,
      env: { API_TARGET: `http://localhost:${E2E_API_PORT}` },
      timeout: SERVER_START_TIMEOUT_MS,
      reuseExistingServer: false,
    },
  ],
});
