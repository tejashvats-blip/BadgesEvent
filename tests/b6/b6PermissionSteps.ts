import type { Page } from '@playwright/test';
import { EventRegistrantsPage } from '../../page-objects/EventRegistrantsPage';
import type { BadgeTemplatesPage } from '../../page-objects/BadgeTemplatesPage';
import type { LoginPage } from '../../page-objects/LoginPage';
import {
  badgesTestEventName,
  badgesTestEventRowMatch,
  badgesTestEventSearch,
} from '../helpers/badgesTestEvent';
import {
  badgesNonAdminConfigured,
  badgesNonAdminPassword,
  badgesNonAdminUsername,
} from '../helpers/badgesNonAdmin';
import { B6 } from '../helpers/uatExpectations';
import { expect } from '../fixtures/badges.fixture';

type StepRunner = {
  step: (title: string, body: () => Promise<void>) => Promise<void>;
  skip: (condition: boolean, description: string) => void;
};

function workspaceSlug() {
  return process.env.BADGES_WORKSPACE ?? 'vsba';
}

function workspaceName() {
  return process.env.BADGES_WORKSPACE_NAME ?? 'Virginia School Boards Association';
}

/** B6.1 — user without Generate Event Badges cannot reach badge features. */
export async function runB6PermissionSteps(
  page: Page,
  loginPage: LoginPage,
  badgeTemplates: BadgeTemplatesPage,
  test: StepRunner
) {
  test.skip(!badgesNonAdminConfigured(), 'Set BADGES_NONADMIN_USERNAME and BADGES_NONADMIN_PASSWORD in .env for B6');

  const adminUsername = process.env.BADGES_USERNAME ?? '';
  const adminPassword = process.env.BADGES_PASSWORD ?? '';
  test.skip(!adminUsername || !adminPassword, 'Set BADGES_USERNAME and BADGES_PASSWORD for B6.1.5 admin restore');

  const nonAdminUsername = badgesNonAdminUsername();
  const nonAdminPassword = badgesNonAdminPassword();
  const events = new EventRegistrantsPage(page);
  const eventName = badgesTestEventName();
  test.skip(!eventName, 'Set BADGES_TEST_EVENT_NAME in .env for B6.1.4 registrants check');

  await test.step('B6.1 — No badges without Generate Event Badges', async () => {
    await test.step(`B6.1.1 — non-admin sign-in (${B6['B6.1.1']})`, async () => {
      await loginPage.signOut();
      await loginPage.signInDirectOrgHome(nonAdminUsername, nonAdminPassword);
      await expect(page.getByRole('link', { name: 'Events' }).first()).toBeVisible({ timeout: 60_000 });
    });

    await test.step(`B6.1.2 — sidebar Events (${B6['B6.1.2']})`, async () => {
      await badgeTemplates.expectNoBadgeTemplatesInSidebar();
    });

    await test.step(`B6.1.3 — direct /badges (${B6['B6.1.3']})`, async () => {
      await badgeTemplates.expectBadgesListInaccessible();
    });

    await test.step(`B6.1.4 — registrants without Generate Badges (${B6['B6.1.4']})`, async () => {
      await events.openRegistrantsForEvent(badgesTestEventSearch(), badgesTestEventRowMatch());
      await events.expectRegistrantsForEvent(eventName);
      await events.selectFirstNRegistrants(3);
      await events.expectGenerateBadgesToolbarHidden();
    });

    await test.step(`B6.1.5 — restore admin (${B6['B6.1.5']})`, async () => {
      await loginPage.signOut();
      await loginPage.signInAndSelectWorkspace(
        adminUsername,
        adminPassword,
        workspaceSlug(),
        workspaceName()
      );
      await badgeTemplates.expectBadgeTemplatesInSidebar();
      await events.openRegistrantsForEvent(badgesTestEventSearch(), badgesTestEventRowMatch());
      await events.selectFirstNRegistrants(3);
      await events.expectGenerateBadgesToolbarVisible();
    });
  });
}
