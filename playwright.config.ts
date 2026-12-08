import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
import fs from 'fs';

const envFile =
  process.env.BADGES_ENV_FILE?.trim() ||
  (process.env.BADGES_ENV === 'qa' ? '.env.qa' : '.env');
if (fs.existsSync(envFile)) {
  dotenv.config({ path: envFile });
} else {
  dotenv.config();
}

const baseURL =
  process.env.PLAYWRIGHT_BASE_URL?.trim() ||
  process.env.BADGES_BASE_URL?.trim() ||
  'https://automation.engagifii-preview1.com';

// Keep page objects in sync with Playwright `use.baseURL` (they read BADGES_BASE_URL).
if (!process.env.BADGES_BASE_URL?.trim()) {
  process.env.BADGES_BASE_URL = baseURL;
}

export default defineConfig({
  testDir: './tests',
  testIgnore: /auth\.setup\.ts/,
  timeout: 15 * 60 * 1000,
  expect: { timeout: 60_000 },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: [
    ['list'],           // line-style output in the terminal
    ['html', { open: 'never' }],  // HTML report; use 'on-failure' or 'always' if you prefer
  ],
  use: {
    baseURL,
    trace: 'on',
    screenshot: 'on',
    video: 'on',
    viewport: { width: 1440, height: 900 },
    headless: false,
    navigationTimeout: 240_000,
    actionTimeout: 60_000,
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: { cookies: [], origins: [] },
      },
    },
  ],
});
