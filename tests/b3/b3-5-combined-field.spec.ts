/**
 * B3.5 only — quick check for combine-field flow (needs Field 2 Title + org line ready).
 *
 * npx playwright test tests/b3/b3-5-combined-field.spec.ts --headed --workers=1
 */
import { BadgeDesignerPage } from '../../page-objects/BadgeDesignerPage';
import { B3 } from '../helpers/uatExpectations';
import { test } from '../fixtures/badges.fixture';
import { openBadgeDesignerForB3 } from './openB3Designer';

test.describe('B3.5 combined field @b3 @b3-5', () => {
  test('B3.5.1–B3.5.5', async ({ page, badgeTemplates }) => {
    await openBadgeDesignerForB3(page, badgeTemplates);
    const designer = new BadgeDesignerPage(page);
    await designer.expectDesignerShell();

    await test.step(`B3.5.1 — open Combine fields (${B3['B3.5.1']})`, async () => {
      await designer.openCombineFieldsFromTitleLine();
    });
    await test.step(`B3.5.2 — second part Organization (${B3['B3.5.2']})`, async () => {
      await designer.chooseOrganizationAsSecondCombinedPart();
    });
    await test.step(`B3.5.3 — name and Dot separator (${B3['B3.5.3']})`, async () => {
      await designer.nameCombinedFieldAndShowSeparators();
    });
    await test.step(`B3.5.4 — Create the combined field (${B3['B3.5.4']})`, async () => {
      await designer.createCombinedTitleAndOrganization();
    });
    await test.step(`B3.5.5 — combined field selected (${B3['B3.5.5']})`, async () => {
      await designer.showCombinedFieldSelectedInReplaceMenu();
    });
  });
});
