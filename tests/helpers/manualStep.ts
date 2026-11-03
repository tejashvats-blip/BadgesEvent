import { Page } from '@playwright/test';

/**
 * Pauses the run so you can perform a UAT step in the browser (upload, drag, PDF check).
 * Set BADGES_SKIP_MANUAL_PAUSE=1 to skip pauses (CI / unattended runs).
 */
export async function manualStep(page: Page, instruction: string) {
  // eslint-disable-next-line no-console
  console.log(`\n━━━━━━━━ MANUAL UAT ━━━━━━━━\n${instruction}\n━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
  if (process.env.BADGES_SKIP_MANUAL_PAUSE === '1') {
    return;
  }
  await page.pause();
}
