import { test as base } from '@playwright/test';
import { BadgeTemplatesPage } from '../../page-objects/BadgeTemplatesPage';
import { LoginPage } from '../../page-objects/LoginPage';

type Fixtures = {
  loginPage: LoginPage;
  badgeTemplates: BadgeTemplatesPage;
};

export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  badgeTemplates: async ({ page }, use) => {
    await use(new BadgeTemplatesPage(page));
  },
  _uiLogin: [
    async ({ page, loginPage }, use, testInfo) => {
      const username = process.env.BADGES_USERNAME ?? '';
      const password = process.env.BADGES_PASSWORD ?? '';
      testInfo.skip(!username || !password, 'Set BADGES_USERNAME and BADGES_PASSWORD in .env.badges.* (BADGES_ENV)');

      const workspaceSlug = process.env.BADGES_WORKSPACE ?? 'vsba';
      const workspaceName =
        process.env.BADGES_WORKSPACE_NAME ?? 'Virginia School Boards Association';

      await page.setViewportSize({ width: 1440, height: 900 });
      await loginPage.signInSelectWorkspaceAndOpenBadges(
        username,
        password,
        workspaceSlug,
        workspaceName
      );

      await use();
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
