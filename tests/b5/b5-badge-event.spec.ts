/**
 * TEMP — B5 only (delete after `npm run test:b1` passes B1–B5 end-to-end).
 *
 * Prerequisites: B5 event (Preview 1 default: decouple event); template exists (default `uat badge89`).
 * Override: BADGES_B5_TEMPLATE_NAME or BADGES_B4/B2/UAT template env vars.
 *
 * npm run test:b5
 */
import { test } from '../fixtures/badges.fixture';
import { badgesB5TestEventName } from '../helpers/badgesTestEvent';
import { runB5BadgeEventSteps } from './b5BadgeEventSteps';
import { B5_ISOLATED_TEMPLATE_NAME, resolveB5TemplateName } from './openB5';

test.describe('B5 print from event @b5 @temp', () => {
  test('B5.1–B5.5 serial', async ({ page, badgeTemplates }, testInfo) => {
    test.skip(!badgesB5TestEventName(), 'Set BADGES_B5_TEST_EVENT_NAME in .env for B5');

    const templateName = resolveB5TemplateName();
    console.log(
      `[badges-uat] B5 template for Generate badges: ${templateName}` +
        (templateName === B5_ISOLATED_TEMPLATE_NAME ? ' (isolated default)' : ' (from env)')
    );

    await runB5BadgeEventSteps(page, badgeTemplates, templateName, test, testInfo);
  });
});
