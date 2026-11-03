/**
 * B3 only — same steps as the main serial spec (B3.1–B3.6).
 * Template should match post–B2.4 state, or set BADGES_DESIGNER_URL.
 *
 * npx playwright test tests/b3/b3-badge-designer.spec.ts --headed --workers=1
 */
import { BadgeDesignerPage } from '../../page-objects/BadgeDesignerPage';
import { test } from '../fixtures/badges.fixture';
import { runB3BadgeDesignerSteps } from './b3BadgeDesignerSteps';
import { openBadgeDesignerForB3 } from './openB3Designer';

test.describe('B3 badge designer @b3', () => {
  test('B3.1–B3.6 serial', async ({ page, badgeTemplates }) => {
    await openBadgeDesignerForB3(page, badgeTemplates);
    const designer = new BadgeDesignerPage(page);
    await designer.expectDesignerShell();
    await runB3BadgeDesignerSteps(designer, test);
  });
});
