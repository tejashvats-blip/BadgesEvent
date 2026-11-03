import type { Page } from '@playwright/test';
import type { BadgeTemplatesPage } from '../../page-objects/BadgeTemplatesPage';

/**
 * Open badge designer for isolated B3 runs.
 * Set BADGES_DESIGNER_URL to a template through B2 (free text removed, Field 1 · Day 1, etc.).
 * Reused uat badges may be mid-B3 — B3.0 clears overrides and restores Field 1 / Field 4 baseline.
 */
export async function openBadgeDesignerForB3(page: Page, badgeTemplates: BadgeTemplatesPage) {
  const designerUrl = process.env.BADGES_DESIGNER_URL?.trim();
  if (designerUrl) {
    await page.goto(designerUrl);
    return;
  }

  await badgeTemplates.goto();
  const row = page.getByRole('link', { name: /uat badge|UAT Badge|New badge template/i }).first();
  await row.click();
}
