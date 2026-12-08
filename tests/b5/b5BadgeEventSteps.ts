import type { Page, TestInfo } from '@playwright/test';
import { EventRegistrantsPage } from '../../page-objects/EventRegistrantsPage';
import type { BadgeTemplatesPage } from '../../page-objects/BadgeTemplatesPage';
import {
  badgesB5TestEventId,
  badgesB5TestEventName,
  badgesB5TestEventSearch,
} from '../helpers/badgesTestEvent';
import { B5 } from '../helpers/uatExpectations';
import { attachBadgePdfToReport, saveBadgePdfToTestResults } from '../helpers/saveDownload';
import { expect } from '../fixtures/badges.fixture';

type StepRunner = {
  step: (title: string, body: () => Promise<void>) => Promise<void>;
  skip: (condition: boolean, description?: string) => void;
  fail: (condition: boolean, description?: string) => void;
};

/** B5.1–B5.5 (+ B5.6 manual note) — Registrants → Generate badges PDF. */
export async function runB5BadgeEventSteps(
  page: Page,
  badgeTemplates: BadgeTemplatesPage,
  templateName: string,
  test: StepRunner,
  testInfo?: TestInfo
) {
  const eventName = badgesB5TestEventName();
  test.skip(!eventName, 'Set BADGES_B5_TEST_EVENT_NAME in .env for B5');

  const events = new EventRegistrantsPage(page);
  let selectedCount = 0;

  await test.step('B5.1 — Open registrants for the test event', async () => {
    await test.step(`B5.1.1 — event registrants (${B5['B5.1.1']})`, async () => {
      await events.openRegistrantsForB5Event({
        name: eventName,
        search: badgesB5TestEventSearch(),
        eventId: badgesB5TestEventId(),
      });
      await events.expectRegistrantsForEvent(eventName);
    });
  });

  await test.step('B5.2 — Select people on the page', async () => {
    await test.step(`B5.2.1 — select page (${B5['B5.2.1']})`, async () => {
      selectedCount = await events.b5SelectAllOnCurrentPage();
      expect(selectedCount).toBeGreaterThan(0);
    });
  });

  await test.step('B5.3 — Generate badges modal', async () => {
    await test.step(`B5.3.1 — template and Avery summary (${B5['B5.3.1']})`, async () => {
      await events.b5OpenGenerateBadgesModal(selectedCount);
      console.log('[badges-b5] B5.3.1 — modal open asserts');
      await events.expectGenerateBadgesModalOpen();
      await events.expectGenerateModalBadgeCountMatches(selectedCount);
      await events.selectTemplateInGenerateBadgesModal(templateName);
      await events.expectGenerateModalLabelStockSummary('5392', selectedCount);
    });

    await test.step(`B5.3.2 — preview registrant (${B5['B5.3.2']})`, async () => {
      await events.expectGenerateModalShowsPreviewRegistrant(/,/);
    });
    console.log('[badges-b5] B5.3 — complete');
  });

  await test.step('B5.4 — Sheet options and print order', async () => {
    await test.step(`B5.4.1 — sheet toggles (${B5['B5.4.1']})`, async () => {
      await events.expectGenerateModalSheetOptionCheckboxesVisible();
      await events.toggleGenerateModalPerforationLines();
    });

    await test.step(`B5.4.2 — sort and group (${B5['B5.4.2']})`, async () => {
      await events.setGenerateModalSortBy('organization');
      await events.setGenerateModalGroupBy('organization');
      await events.expectGenerateModalGroupingVisible();
    });

    await events.expectGenerateButtonReady();
    console.log('[badges-b5] B5.4 — complete');
  });

  await test.step('B5.5 — Download the badge sheet PDF', async () => {
    await test.step(`B5.5.1 — generate PDF (${B5['B5.5.1']})`, async () => {
      const download = await events.b5ClickGenerateBadgesPdfButton(selectedCount);
      const pdfPath = await saveBadgePdfToTestResults(download, 'b5-registrants-badges-sheet.pdf');
      expect(pdfPath).toMatch(/test-results[\\/]badges-pdf[\\/].+\.pdf$/iu);
      await attachBadgePdfToReport(testInfo, pdfPath, 'b5-registrants-badges-sheet.pdf');
    });
  });

  await test.step(`B5.6 — Avery print (${B5['B5.6.1']})`, async () => {
    testInfo?.annotations.push({
      type: 'manual',
      description:
        'Board B5.6: print the downloaded PDF on physical Avery stock for the template label size. Not automated.',
    });
  });

  await badgeTemplates.goto();
}