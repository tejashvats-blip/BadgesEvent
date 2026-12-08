import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { badgesInteractiveRoot } from '../../page-objects/badgesAppHost';
import type { BadgeTemplatesPage } from '../../page-objects/BadgeTemplatesPage';
import { openBadgeDesignerForUat, resolveUatDesignerTemplateName } from '../b2/openB2Designer';

/**
 * Open badge designer for isolated B4 runs (temporary until full B1–B4 serial is green).
 * Preview 1: list rows live in iframe[title="Badges"] — use openDesignerByName / openBadgeDesignerForUat.
 * Set BADGES_DESIGNER_URL to skip the list, or BADGES_B4_TEMPLATE_NAME for row + B4.4/B4.5 copy steps.
 */
export async function openBadgeDesignerForB4(page: Page, badgeTemplates: BadgeTemplatesPage) {
  const designerUrl = process.env.BADGES_DESIGNER_URL?.trim();
  if (designerUrl) {
    await page.goto(designerUrl);
    return;
  }

  const templateName = resolveB4TemplateName();
  if (templateName) {
    await badgeTemplates.goto();
    await badgeTemplates.openDesignerByName(templateName);
    console.log(`[badges-b4] opened template: ${templateName}`);
    return;
  }

  await openBadgeDesignerForUat(page, badgeTemplates);
}

/** Row name for B4.4 list chips and B4.5 (copy) — must match the open template. */
export function resolveB4TemplateName(): string {
  return (
    process.env.BADGES_B4_TEMPLATE_NAME?.trim() ||
    process.env.BADGES_B2_TEMPLATE_NAME?.trim() ||
    process.env.BADGES_UAT_TEMPLATE_NAME?.trim() ||
    resolveUatDesignerTemplateName() ||
    ''
  );
}

/** When only BADGES_DESIGNER_URL is set, read the template title from the designer (iframe on Preview 1). */
export async function resolveB4TemplateNameOnPage(page: Page): Promise<string> {
  const fromEnv = resolveB4TemplateName();
  if (fromEnv) return fromEnv;

  const root = badgesInteractiveRoot(page);
  const nameField = root.getByRole('textbox', { name: 'Template name' });
  if (await nameField.isVisible().catch(() => false)) {
    return (await nameField.inputValue()).trim();
  }

  const title = root.getByRole('heading', { level: 1 }).first();
  await expect(title).toBeVisible({ timeout: 60_000 });
  const text = (await title.innerText()).trim();
  const slash = text.lastIndexOf('/');
  return slash >= 0 ? text.slice(slash + 1).trim() : text;
}
