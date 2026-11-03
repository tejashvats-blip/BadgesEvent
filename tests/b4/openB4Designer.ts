import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import type { BadgeTemplatesPage } from '../../page-objects/BadgeTemplatesPage';

/**
 * Open badge designer for isolated B4 runs (temporary until full B1–B4 serial is green).
 * Set BADGES_DESIGNER_URL to skip the list, or BADGES_B4_TEMPLATE_NAME for list row + Applies to / Delete copy steps.
 */
export async function openBadgeDesignerForB4(page: Page, badgeTemplates: BadgeTemplatesPage) {
  const designerUrl = process.env.BADGES_DESIGNER_URL?.trim();
  if (designerUrl) {
    await page.goto(designerUrl);
    return;
  }

  const templateName = resolveB4TemplateName();
  if (templateName) {
    await badgeTemplates.openDesigner(templateName);
    return;
  }

  await badgeTemplates.goto();
  const row = page.getByRole('link', { name: /uat badge|UAT Badge|New badge template/i }).first();
  await row.click();
}

/** Row name for B4.4 list chips and B4.5 (copy) — must match the open template. */
export function resolveB4TemplateName(): string {
  return (
    process.env.BADGES_B4_TEMPLATE_NAME?.trim() ||
    process.env.BADGES_B2_TEMPLATE_NAME?.trim() ||
    process.env.BADGES_UAT_TEMPLATE_NAME?.trim() ||
    ''
  );
}

/** When only BADGES_DESIGNER_URL is set, read the template title from the designer header. */
export async function resolveB4TemplateNameOnPage(page: Page): Promise<string> {
  const fromEnv = resolveB4TemplateName();
  if (fromEnv) return fromEnv;

  const nameField = page.getByRole('textbox', { name: 'Template name' });
  if (await nameField.isVisible().catch(() => false)) {
    return (await nameField.inputValue()).trim();
  }

  const title = page.getByRole('heading', { level: 1 }).first();
  await expect(title).toBeVisible({ timeout: 60_000 });
  return (await title.innerText()).trim();
}
