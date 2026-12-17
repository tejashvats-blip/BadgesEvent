/**
 * Log into Preview 1 automation shell, then pause for manual steps (participants export).
 * Usage: node scripts/login-preview1-pause.mjs
 */
import { chromium } from '@playwright/test';
import { loadBadgesEnvFile } from './badgesEnvFile.mjs';

loadBadgesEnvFile();

const baseURL = process.env.BADGES_BASE_URL?.trim() || 'https://automation.engagifii-preview1.com';
const username = process.env.BADGES_USERNAME?.trim();
const password = process.env.BADGES_PASSWORD?.trim();

if (!username || !password) {
  console.error(
    'Set BADGES_USERNAME and BADGES_PASSWORD in .env.badges.dev (.automation / .prod via BADGES_ENV)'
  );
  process.exit(1);
}

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
const page = await context.newPage();

await page.goto(`${baseURL}/pages/home`, { waitUntil: 'domcontentloaded' });
await page.waitForURL(/preview1|automation\.engagifii/i, { timeout: 120_000 }).catch(() => {});

if (/Account\/Login|azurewebsites\.net/i.test(page.url())) {
  await page.getByRole('textbox', { name: 'Username' }).fill(username);
  await page.getByPlaceholder('Enter Password').fill(password);
  await page.getByRole('button', { name: 'LOG IN' }).click();
  await page.waitForURL(/automation\.engagifii(?:-(?:preview1|qa|support|hotfix))?\.com/i, {
    timeout: 120_000,
  });
}

await page.locator('a').filter({ hasText: 'event' }).first().click({ timeout: 60_000 }).catch(() => {});
console.log('[login-preview1-pause] Logged in. Browser open — continue All Events → Participants export manually.');
console.log('[login-preview1-pause] Press Resume in Playwright Inspector if paused, or close the browser when done.');

await page.pause();

await browser.close();
