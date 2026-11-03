import type { Page, TestInfo } from '@playwright/test';
import { EventRegistrantsPage } from '../../page-objects/EventRegistrantsPage';
import type { BadgeTemplatesPage } from '../../page-objects/BadgeTemplatesPage';
import {
  badgesTestEventName,
  badgesTestEventRowMatch,
  badgesTestEventSearch,
} from '../helpers/badgesTestEvent';
import { B5 } from '../helpers/uatExpectations';
import { saveBadgePdfToTestResults } from '../helpers/saveDownload';
import { expect } from '../fixtures/badges.fixture';

type StepRunner = {
  step: (title: string, body: () => Promise<void>) => Promise<void>;
};

/** B5.1–B5.5 (+ B5.6 manual note) — Registrants → Generate badges PDF. */
export async function runB5BadgeEventSteps(
  page: Page,
  badgeTemplates: BadgeTemplatesPage,
  templateName: string,
  test: StepRunner,
  testInfo?: TestInfo
) {
  const eventName = badgesTestEventName();
  test.skip(!eventName, 'Set BADGES_TEST_EVENT_NAME in .env for B5');

  const events = new EventRegistrantsPage(page);
  let selectedCount = 0;

  await test.step('B5.1 — Open registrants for the test event', async () => {
    await test.step(`B5.1.1 — event registrants (${B5['B5.1.1']})`, async () => {
      await events.openRegistrantsForEvent(badgesTestEventSearch(), badgesTestEventRowMatch());
      await events.expectRegistrantsForEvent(eventName);
    });
  });

  await test.step('B5.2 — Select people on the page', async () => {
    await test.step(`B5.2.1 — select page (${B5['B5.2.1']})`, async () => {
      await events.selectAllOnCurrentPage();
      const toolbar = events.selectedCountFromToolbar();
      await expect(toolbar).toBeVisible();
      const label = (await toolbar.innerText()).trim();
      const match = label.match(/\((\d+)\)/);
      selectedCount = match ? Number(match[1]) : 0;
      expect(selectedCount).toBeGreaterThan(0);
    });
  });

  await test.step('B5.3 — Generate badges modal', async () => {
    await test.step(`B5.3.1 — template and Avery summary (${B5['B5.3.1']})`, async () => {
      await events.openGenerateBadgesModal();
      await events.expectGenerateBadgesModalOpen(selectedCount);
      await events.selectTemplateInGenerateBadgesModal(templateName);
      await events.expectGenerateModalLabelStockSummary('5392', selectedCount);
    });

    await test.step(`B5.3.2 — preview registrant (${B5['B5.3.2']})`, async () => {
      await events.expectGenerateModalShowsPreviewRegistrant(/,/);
    });
  });

  await test.step('B5.4 — Sheet options and print order', async () => {
    await test.step(`B5.4.1 — sheet toggles (${B5['B5.4.1']})`, async () => {
      await expect(page.getByRole('checkbox', { name: /Perforation lines/i })).toBeVisible();
      await expect(page.getByRole('checkbox', { name: /Stock label/i })).toBeVisible();
      await events.toggleGenerateModalPerforationLines();
    });

    await test.step(`B5.4.2 — sort and group (${B5['B5.4.2']})`, async () => {
      await events.setGenerateModalSortBy('organization');
      await events.setGenerateModalGroupBy('organization');
      await expect(page.getByText(/Group|Organization/i).first()).toBeVisible();
    });
  });

  await test.step('B5.5 — Download the badge sheet PDF', async () => {
    await test.step(`B5.5.1 — generate PDF (${B5['B5.5.1']})`, async () => {
      const download = await events.confirmGenerateBadgesPdfDownload();
      const pdfPath = await saveBadgePdfToTestResults(download, 'b5-registrants-badges-sheet.pdf');
      expect(pdfPath).toMatch(/test-results[\\/]badges-pdf/u);
      await testInfo?.attach('B5.5-badges-pdf', {
        path: pdfPath,
        contentType: 'application/pdf',
      });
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
