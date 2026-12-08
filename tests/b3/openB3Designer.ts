import type { Page } from '@playwright/test';
import type { BadgeTemplatesPage } from '../../page-objects/BadgeTemplatesPage';
import { openBadgeDesignerForUat } from '../b2/openB2Designer';

/**
 * Open badge designer for isolated B3 runs.
 * Set BADGES_DESIGNER_URL to skip the list, or BADGES_B3_TEMPLATE_NAME / BADGES_B2_TEMPLATE_NAME.
 * Reused uat badges may be mid-B3 — B3.0 clears overrides and restores Field 1 / Field 4 baseline.
 */
export async function openBadgeDesignerForB3(page: Page, badgeTemplates: BadgeTemplatesPage) {
  await openBadgeDesignerForUat(page, badgeTemplates);
}
