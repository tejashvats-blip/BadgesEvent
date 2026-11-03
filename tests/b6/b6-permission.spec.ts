/**
 * TEMP — B6 only (delete after `npm run test:b1` passes B1–B6 end-to-end).
 *
 * Requires BADGES_NONADMIN_USERNAME / BADGES_NONADMIN_PASSWORD (role without Generate Event Badges)
 * and BADGES_TEST_EVENT_NAME for the registrants check.
 *
 * npm run test:b6
 */
import { test } from '../fixtures/badges.fixture';
import { badgesNonAdminConfigured } from '../helpers/badgesNonAdmin';
import { badgesTestEventName } from '../helpers/badgesTestEvent';
import { runB6PermissionSteps } from './b6PermissionSteps';

test.describe('B6 without permission @b6 @temp', () => {
  test('B6.1 serial', async ({ page, loginPage, badgeTemplates }) => {
    test.skip(!badgesNonAdminConfigured(), 'Set BADGES_NONADMIN_* in .env for B6');
    test.skip(!badgesTestEventName(), 'Set BADGES_TEST_EVENT_NAME in .env for B6');

    await runB6PermissionSteps(page, loginPage, badgeTemplates, test);
  });
});
