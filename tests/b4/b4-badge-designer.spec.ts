/**
 * TEMP — B4 only (delete this file after `npm run test:b1` passes B1–B4 end-to-end).
 * Same steps as the main serial spec (B4.0–B4.5).
 *
 * Prerequisites: template through B3 (or B3-equivalent state); `.env` with BADGES_TEST_EVENT_NAME.
 * Optional: BADGES_B4_TEMPLATE_NAME (or BADGES_B2_TEMPLATE_NAME), BADGES_PREVIEW_REGISTRANT_SEARCH,
 * BADGES_DESIGNER_URL to open a specific designer URL.
 *
 * Preview 1 — `.env`: BADGES_BASE_URL (preview1), BADGES_TEST_EVENT_NAME, login vars.
 *
 * npm run test:b4
 * $env:BADGES_B4_TEMPLATE_NAME="uat badge49"; npm run test:b4
 * npx playwright test tests/b4/b4-badge-designer.spec.ts --debug
 */
import { BadgeDesignerPage } from '../../page-objects/BadgeDesignerPage';
import { test } from '../fixtures/badges.fixture';
import { badgesTestEventName } from '../helpers/badgesTestEvent';
import { runB4BadgeDesignerSteps } from './b4BadgeDesignerSteps';
import { openBadgeDesignerForB4, resolveB4TemplateNameOnPage } from './openB4Designer';

test.describe('B4 badge designer @b4 @temp', () => {
  test('B4.0–B4.5 serial', async ({ page, badgeTemplates }) => {
    test.skip(!badgesTestEventName(), 'Set BADGES_TEST_EVENT_NAME in .env for B4');

    await openBadgeDesignerForB4(page, badgeTemplates);
    const designer = new BadgeDesignerPage(page);
    await designer.expectDesignerShell();

    const templateName = await resolveB4TemplateNameOnPage(page);
    test.skip(!templateName, 'Set BADGES_B4_TEMPLATE_NAME or open a template so the list/delete steps know the row name');

    await runB4BadgeDesignerSteps(designer, badgeTemplates, templateName, test);
  });
});
