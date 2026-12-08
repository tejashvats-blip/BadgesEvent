import type { BadgeDesignerPage } from '../../page-objects/BadgeDesignerPage';
import { B3 } from '../helpers/uatExpectations';
import { expect } from '../fixtures/badges.fixture';

type StepRunner = {
  step: (title: string, body: () => Promise<void>) => Promise<void>;
};

/** B3.1–B3.6 — shared by main serial spec and tests/b3/*. */
export async function runB3BadgeDesignerSteps(designer: BadgeDesignerPage, test: StepRunner) {
  await test.step('B3.0 — baseline (no display overrides on reused templates)', async () => {
    await designer.ensureDesignerBaselineForB3();
    const sampleDates = await designer.checkField4MatchesSampleEventDates();
    if (!sampleDates.pass) {
      expect
        .soft(
          sampleDates.pass,
          `B3.0 sample Event dates after clearing overrides\n  Expected: ${sampleDates.expected}\n  Received: ${sampleDates.received}`
        )
        .toBe(true);
    }
  });

  await test.step('B3.1 — Lines, chips and hover tags', async () => {
    await test.step(`B3.1.1 — hover each line (${B3['B3.1.1']})`, async () => {
      await designer.expectBadgeLineHoverTags();
    });

    await test.step(`B3.1.2 — edit event-name line (${B3['B3.1.2']})`, async () => {
      await designer.openField1Editor();
    });

    await test.step(`B3.1.3 — Replace field menu (${B3['B3.1.3']})`, async () => {
      await designer.openReplaceFieldMenu();
    });
  });

  await test.step('B3.2 — One field per line, swapped from the menu', async () => {
    await test.step(`B3.2.1 — swap to Event location (${B3['B3.2.1']})`, async () => {
      await designer.swapField1ToEventLocation();
    });

    await test.step(`B3.2.2 — swap back to Event name (${B3['B3.2.2']})`, async () => {
      await designer.swapField1BackToEventName();
    });

    await test.step(`B3.2.3 — type Day 1 after the chip (${B3['B3.2.3']})`, async () => {
      await designer.appendDay1AfterField1Chip();
    });
  });

  await test.step('B3.3 — Empty a line and bring it back', async () => {
    await test.step(`B3.3.1 — empty Event dates (${B3['B3.3.1']})`, async () => {
      await designer.emptyField4();
    });

    await test.step(`B3.3.2 — insert Event dates again (${B3['B3.3.2']})`, async () => {
      await designer.restoreField4EventDates();
    });

    await test.step(`B3.3.3 — Backspace Title chip, then restore (${B3['B3.3.3']})`, async () => {
      await designer.removeTitleChipWithBackspaceAndRestore();
    });
  });

  await test.step('B3.4 — Format a line', async () => {
    await test.step(`B3.4.1 — bold, size, color, highlight (${B3['B3.4.1']})`, async () => {
      await designer.formatOrganizationLine();
    });

    await test.step(`B3.4.2 — ALL CAPS (${B3['B3.4.2']})`, async () => {
      await designer.setOrganizationAllCaps();
    });

    await test.step(`B3.4.3 — font Allura (${B3['B3.4.3']})`, async () => {
      await designer.setOrganizationFontAllura();
    });

    await test.step(`B3.4.4 — reset line formatting (${B3['B3.4.4']})`, async () => {
      await designer.resetOrganizationLineFormatting();
    });
  });

  await test.step('B3.5 — A combined field', async () => {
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

  await test.step('B3.6 — A display override', async () => {
    await test.step(`B3.6.1 — Title prints Director of Programs (${B3['B3.6.1']})`, async () => {
      await designer.addTitleDisplayOverride();
    });

    await test.step(`B3.6.2 — edit wording to Programs Director (${B3['B3.6.2']})`, async () => {
      await designer.editTitleOverrideToProgramsDirector();
    });

    await test.step(`B3.6.3 — whole-value Oct does not fire (${B3['B3.6.3']})`, async () => {
      await designer.showOctWholeValueWouldNotFire();
    });

    await test.step(`B3.6.4 — contains mode prints October (${B3['B3.6.4']})`, async () => {
      await designer.swapOctOverrideToContains();
      const monthCheck = await designer.checkEventDatesMonthOnBadgeCard('full');
      if (!monthCheck.pass) {
        expect
          .soft(
            monthCheck.pass,
            `B3.6.4 Event Dates month prefix\n  Expected: ${monthCheck.expected}\n  Received month: ${monthCheck.receivedMonth || '(none)'}\n  Full line: ${monthCheck.received}`
          )
          .toBe(true);
      }
    });

    await test.step(`B3.6.5 — remove both rules (${B3['B3.6.5']})`, async () => {
      await designer.removeBothDisplayOverrides();
      const sampleDates = await designer.checkField4MatchesSampleEventDates();
      expect
        .soft(
          sampleDates.pass,
          `B3.6.5 sample Event dates after removing overrides\n  Expected: ${sampleDates.expected}\n  Received: ${sampleDates.received}`
        )
        .toBe(true);
    });
  });
}
