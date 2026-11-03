import { expect, Locator, Page } from '@playwright/test';

export class LoginPage {
  readonly page: Page;
  readonly username: Locator;
  readonly passwordLegacy: Locator;
  readonly loginButtonLegacy: Locator;
  readonly email: Locator;
  readonly password: Locator;
  readonly signInButton: Locator;
  readonly signOutButton: Locator;
  readonly selectWorkspaceHeading: Locator;
  readonly workspaceSearch: Locator;
  readonly badgeTemplatesHeading: Locator;

  constructor(page: Page) {
    this.page = page;
    this.username = page.getByRole('textbox', { name: 'Username' });
    this.passwordLegacy = page.getByPlaceholder('Enter Password');
    this.loginButtonLegacy = page.getByRole('button', { name: 'LOG IN' });
    this.email = page.getByRole('textbox', { name: 'Email' });
    this.password = page.getByRole('textbox', { name: 'Password' });
    this.signInButton = page.getByRole('button', { name: 'Sign In' });
    this.signOutButton = page.getByRole('banner').getByRole('button', { name: 'Sign out' });
    this.selectWorkspaceHeading = page.getByRole('heading', {
      name: 'Select Workspace',
      level: 1,
    });
    this.workspaceSearch = page
      .getByRole('textbox', { name: /search workspaces/i })
      .or(page.getByPlaceholder(/search workspaces/i))
      .or(page.getByRole('searchbox'));
    this.badgeTemplatesHeading = page.getByRole('heading', {
      name: 'Badge templates',
      level: 1,
    });
  }

  async isOnWorkspacePicker() {
    return this.selectWorkspaceHeading.isVisible({ timeout: 5000 }).catch(() => false);
  }

  private async submitEventUpgradesLoginForm(username: string, password: string) {
    await expect(this.email).toBeVisible({ timeout: 60_000 });
    await this.email.fill(username);
    await this.password.fill(password);
    await this.signInButton.click();
  }

  private async submitEventUpgradesLogin(username: string, password: string) {
    await this.submitEventUpgradesLoginForm(username, password);
    await expect(this.selectWorkspaceHeading).toBeVisible({ timeout: 120_000 });
  }

  /** Sign in on Event Upgrades `/login` (always fills the form). */
  async loginViaUi(username: string, password: string) {
    if (await this.isOnWorkspacePicker()) {
      return;
    }
    if (await this.badgeTemplatesHeading.isVisible({ timeout: 2000 }).catch(() => false)) {
      return;
    }

    if (this.page.url().includes('/login')) {
      await this.submitEventUpgradesLogin(username, password);
      return;
    }

    if (await this.email.isVisible({ timeout: 5000 }).catch(() => false)) {
      await this.submitEventUpgradesLogin(username, password);
      return;
    }

    if (await this.username.isVisible({ timeout: 5000 }).catch(() => false)) {
      await this.username.fill(username);
      await this.passwordLegacy.fill(password);
      await this.loginButtonLegacy.click();
      await expect(this.selectWorkspaceHeading).toBeVisible({ timeout: 120_000 });
      return;
    }

    if (await this.isOnWorkspacePicker()) {
      return;
    }

    throw new Error(`No login form found at ${this.page.url()}`);
  }

  async selectWorkspace(
    workspaceSlug: string,
    workspaceName = 'Virginia School Boards Association'
  ) {
    if (!(await this.isOnWorkspacePicker())) {
      return;
    }

    await this.workspaceSearch.clear();
    await this.workspaceSearch.fill(workspaceSlug);

    const slugLine = this.page.getByText(workspaceSlug, { exact: true });
    await expect(slugLine).toBeVisible({ timeout: 30_000 });

    const titlePattern = new RegExp(workspaceName, 'i');
    const virginiaHeading = this.page.getByRole('heading', {
      level: 3,
      name: titlePattern,
    });
    await expect(virginiaHeading).toBeVisible({ timeout: 30_000 });

    const virginiaLogo = this.page.getByRole('img', { name: titlePattern });
    if (await virginiaLogo.isVisible().catch(() => false)) {
      await virginiaLogo.click();
    } else {
      await virginiaHeading.click();
    }

    await this.page.waitForURL((url) => !url.pathname.includes('/workspaces'), {
      timeout: 120_000,
    });
    await this.page.waitForLoadState('domcontentloaded');
    await expect(this.signOutButton).toBeVisible({ timeout: 120_000 });
    await expect(this.page.getByRole('link', { name: 'Events' }).first()).toBeVisible({
      timeout: 60_000,
    });
  }

  /** Login → workspace → badge templates list. */
  async signInSelectWorkspaceAndOpenBadges(
    username: string,
    password: string,
    workspaceSlug: string,
    workspaceName?: string
  ) {
    await this.page.goto('/login', { waitUntil: 'domcontentloaded' });
    await this.loginViaUi(username, password);
    await this.selectWorkspace(
      workspaceSlug,
      workspaceName ?? process.env.BADGES_WORKSPACE_NAME ?? 'Virginia School Boards Association'
    );
    await this.page.goto('/badges', { waitUntil: 'domcontentloaded' });
    await expect(this.badgeTemplatesHeading).toBeVisible({ timeout: 120_000 });
  }

  async ensureLoggedIn(username: string, password: string) {
    await this.page.goto('/login', { waitUntil: 'domcontentloaded' });
    await this.loginViaUi(username, password);
  }

  /** B6 — leave workspace session and return to Event Upgrades login or workspace picker. */
  async signOut() {
    if (!(await this.signOutButton.isVisible({ timeout: 10_000 }).catch(() => false))) {
      await this.page.goto('/login', { waitUntil: 'domcontentloaded' });
      return;
    }
    await this.signOutButton.click();
    await expect(this.email.or(this.selectWorkspaceHeading)).toBeVisible({ timeout: 120_000 });
  }

  /** Sign in and pick workspace (does not open badge templates). */
  async signInAndSelectWorkspace(
    username: string,
    password: string,
    workspaceSlug: string,
    workspaceName?: string
  ) {
    await this.page.goto('/login', { waitUntil: 'domcontentloaded' });
    await this.loginViaUi(username, password);
    await this.selectWorkspace(
      workspaceSlug,
      workspaceName ?? process.env.BADGES_WORKSPACE_NAME ?? 'Virginia School Boards Association'
    );
  }

  /**
   * B6 — restricted user with one org: no Select Workspace; lands on org home (Events visible).
   */
  async signInDirectOrgHome(username: string, password: string) {
    await this.page.goto('/login', { waitUntil: 'domcontentloaded' });
    if (await this.signOutButton.isVisible({ timeout: 5000 }).catch(() => false)) {
      return;
    }
    await this.submitEventUpgradesLoginForm(username, password);
    if (await this.isOnWorkspacePicker()) {
      throw new Error(
        'Expected single-org sign-in without workspace picker — check BADGES_NONADMIN_USERNAME'
      );
    }
    await expect(this.signOutButton).toBeVisible({ timeout: 120_000 });
    await expect(this.page.getByRole('link', { name: 'Events' }).first()).toBeVisible({
      timeout: 60_000,
    });
  }
}
