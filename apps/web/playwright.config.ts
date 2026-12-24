import { loadEnvConfig } from '@next/env';
import { defineConfig, devices } from '@playwright/test';
import { normalizeBasePath } from './src/lib/base-path';

loadEnvConfig(process.cwd());

const port = Number(process.env.PREVIEW_PORT ?? 3101);
const basePath = normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH);
const configuredBaseURL =
  process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${port}${basePath}`;
const baseURL = configuredBaseURL.endsWith('/')
  ? configuredBaseURL
  : `${configuredBaseURL}/`;
const isLocal = ['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'list',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    trace: 'on-first-retry',
    serviceWorkers: 'block',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: isLocal
    ? {
        command:
          'npm run build -w @branz/contracts && npm run build -w web && npm run preview -w web',
        cwd: '../..',
        url: baseURL,
        reuseExistingServer: !process.env.CI && basePath === '',
        timeout: 300_000,
      }
    : undefined,
});
