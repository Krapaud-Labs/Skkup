import { defineConfig } from '@playwright/test';

const qaPort = process.env.QA_PORT ?? '3100';
const baseURL = process.env.QA_BASE_URL ?? `http://127.0.0.1:${qaPort}`;

export default defineConfig({
  testDir: './e2e',
  testMatch: ['chrome-window-responsive.spec.ts'],
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  reporter: process.env.CI ? 'line' : 'list',
  outputDir: 'test-results/chrome-responsive',
  use: {
    channel: 'chrome',
    headless: false,
    viewport: null,
    baseURL,
    launchOptions: {
      args: ['--window-size=1440,1000'],
    },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: process.env.QA_BASE_URL ? undefined : {
    command: `npm run dev -- --hostname 127.0.0.1 --port ${qaPort}`,
    url: `http://127.0.0.1:${qaPort}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
