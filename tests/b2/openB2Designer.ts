import type { Page } from '@playwright/test';
import { badgesSeedTemplateName } from '../helpers/badgesTestEvent';
import { latestUatBadgeRenameFromCounter } from '../helpers/uatBadgeRunName';
import type { BadgeTemplatesPage } from '../../page-objects/BadgeTemplatesPage';

/** Template row for isolated B2 / B3 / B4 designer opens (env → counter → seed). */
export function resolveUatDesignerTemplateName(): string | undefined {
  return (
    process.env.BADGES_B3_TEMPLATE_NAME?.trim() ||
    process.env.BADGES_B4_TEMPLATE_NAME?.trim() ||
    process.env.BADGES_B2_TEMPLATE_NAME?.trim() ||
    process.env.BADGES_UAT_TEMPLATE_NAME?.trim() ||
    latestUatBadgeRenameFromCounter() ||
    undefined
  );
}

/** @deprecated use resolveUatDesignerTemplateName */
export function resolveB2TemplateName(): string | undefined {
  return resolveUatDesignerTemplateName();
}

/**
 * Open badge designer for isolated B2.4 / B2.5 runs.
 * Prefer BADGES_DESIGNER_URL, else list search + exact row name (Uat badges, uat badgeN).
 */
export async function openBadgeDesignerForB2(page: Page, badgeTemplates: BadgeTemplatesPage) {
  const designerUrl = process.env.BADGES_DESIGNER_URL?.trim();
  if (designerUrl) {
    await page.goto(designerUrl);
    return;
  }

  await badgeTemplates.goto();
  await badgeTemplates.filterAll.click({ timeout: 30_000 }).catch(() => {});

  const candidates = [
    resolveUatDesignerTemplateName(),
    badgesSeedTemplateName(),
  ].filter((name, index, list): name is string => !!name && list.indexOf(name) === index);

  for (const templateName of candidates) {
    try {
      await badgeTemplates.openDesignerByName(templateName);
      console.log(`[badges-designer] opened template: ${templateName}`);
      return;
    } catch {
      await badgeTemplates.clearSearch().catch(() => {});
    }
  }

  await badgeTemplates.openDesignerByPartial(/uat badges?|Uat badges|UAT Badge/i);
  console.log('[badges-designer] opened template via partial row match');
}

/** Shared list → designer open (Preview 1 iframe-safe). */
export async function openBadgeDesignerForUat(page: Page, badgeTemplates: BadgeTemplatesPage) {
  await openBadgeDesignerForB2(page, badgeTemplates);
}
