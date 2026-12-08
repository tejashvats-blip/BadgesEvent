import type { BadgeDesignerPage } from '../../page-objects/BadgeDesignerPage';
import type { BadgeTemplatesPage } from '../../page-objects/BadgeTemplatesPage';
import {
  badgesPreviewRegistrantSearch,
  badgesTestEventName,
  badgesTestEventRowMatch,
  badgesTestEventSearch,
  badgesTestEventDatesReplacePattern,
  badgesAppliesToEventType,
  badgesWorkspaceCode,
} from '../helpers/badgesTestEvent';
import { B4 } from '../helpers/uatExpectations';
import { expect } from '../fixtures/badges.fixture';

type StepRunner = {
  step: (title: string, body: () => Promise<void>) => Promise<void>;
};

/** B4.1–B4.5 — shared by main serial spec and optional tests/b4/*. */
export async function runB4BadgeDesignerSteps(
  designer: BadgeDesignerPage,
  badgeTemplates: BadgeTemplatesPage,
  templateName: string,
  test: StepRunner
) {
  const eventName = badgesTestEventName();
  test.skip(!eventName, 'Set BADGES_TEST_EVENT_NAME in .env for B4 preview steps');

  const eventSearch = badgesTestEventSearch();
  const eventRow = badgesTestEventRowMatch();
  const workspace = badgesWorkspaceCode();

  await test.step('B4.0 — sample preview baseline', async () => {
    await designer.ensurePreviewOnSampleData(workspace);
  });

  await test.step('B4.1 — Preview with the test event', async () => {
    await test.step(`B4.1.1 — pick test event (${B4['B4.1.1']})`, async () => {
      await designer.previewWithTestEvent(eventSearch, eventRow);
    });

    await test.step(`B4.1.2 — Replace field event values (${B4['B4.1.2']})`, async () => {
      await designer.expectReplaceFieldMenuShowsEventValues(
        eventName,
        badgesTestEventDatesReplacePattern()
      );
    });

    await test.step(`B4.1.3 — back to Sample data (${B4['B4.1.3']})`, async () => {
      await designer.returnPreviewToSampleData(workspace, eventName);
    });
  });

  await test.step('B4.2 — Preview as a registrant', async () => {
    await test.step('B4.2.0 — preview test event again for registrant search', async () => {
      await designer.previewWithTestEvent(eventSearch, eventRow);
    });

    await test.step(`B4.2.1 — search registrants (${B4['B4.2.1']})`, async () => {
      await designer.searchPreviewRegistrants(badgesPreviewRegistrantSearch());
    });

    await test.step(`B4.2.2 — pick registrant (${B4['B4.2.2']})`, async () => {
      await designer.pickFirstPreviewRegistrant(badgesPreviewRegistrantSearch());
    });

    await test.step(`B4.2.3 — Sample link (${B4['B4.2.3']})`, async () => {
      await designer.leaveRegistrantPreviewViaSampleLink();
    });
  });

  await test.step('B4.3 — Print preview', async () => {
    await test.step(`B4.3.1 — open print preview (${B4['B4.3.1']})`, async () => {
      await designer.openPrintPreview();
    });

    await test.step(`B4.3.2 — back to Edit (${B4['B4.3.2']})`, async () => {
      await designer.leavePrintPreview();
    });
  });

  await test.step('B4.4 — Applies to', async () => {
    await test.step(`B4.4.1 — Events types (${B4['B4.4.1']})`, async () => {
      await designer.expectAppliesToEventsSection();
    });

    await test.step(`B4.4.2 — All event types (${B4['B4.4.2']})`, async () => {
      await designer.assignAllEventTypes();
    });

    await test.step(`B4.4.3 — Classes types (${B4['B4.4.3']})`, async () => {
      await designer.expectAppliesToClassesSection();
    });

    await test.step(`B4.4.4 — list chips (${B4['B4.4.4']})`, async () => {
      await designer.expectAppliesToAssignment(/All events/i);
      await designer.returnToList();
      await badgeTemplates.ensureTemplateListed(templateName);
      await expect(badgeTemplates.rowLink(templateName, /All events/i)).toBeVisible({
        timeout: 30_000,
      });
      await badgeTemplates.openDesigner(templateName, /All events/i);
      await badgeTemplates.releaseTemplateListSearch();
    });

    await test.step(`B4.4.5 — Clear all and one type (${B4['B4.4.5']})`, async () => {
      await designer.clearAppliesToAssignments();
      await designer.assignSingleEventType(badgesAppliesToEventType());
    });
  });

  await test.step('B4.5 — The ⋯ menu', async () => {
    const br = badgeTemplates.root;
    let copyName = `${templateName} (copy)`;

    await test.step(`B4.5.1 — Copy (${B4['B4.5.1']})`, async () => {
      copyName = await designer.duplicateFromMoreActions(templateName);
    });

    await test.step(`B4.5.2 — Reset design Cancel (${B4['B4.5.2']})`, async () => {
      await designer.cancelResetDesignFromMoreActions();
    });

    await test.step(`B4.5.3 — copy still on designer (${B4['B4.5.3']})`, async () => {
      await designer.expectDesignerTemplateTab(copyName);
    });

    await test.step(`B4.5.4 — Delete copy (${B4['B4.5.4']})`, async () => {
      await designer.returnToList();
      const copyRows = badgeTemplates.rowLinksForTemplate(copyName);
      const copiesBefore = await copyRows.count();
      await badgeTemplates.openActionsMenu(copyName);
      await br.getByRole('menuitem', { name: 'Delete' }).click();
      await br.getByRole('button', { name: 'Delete' }).click();
      await expect(br.getByText(/Badge template deleted/i)).toBeVisible({ timeout: 30_000 });
      await expect(copyRows).toHaveCount(Math.max(0, copiesBefore - 1));
      await badgeTemplates.openDesignerViaActionsMenu(templateName);
      await badgeTemplates.releaseTemplateListSearch();
      await designer.expectDesignerShell();
    });
  });
}
