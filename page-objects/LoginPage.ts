import { expect, Locator, Page } from '@playwright/test';
import {
  BADGES_IFRAME_READY_TIMEOUT,
  badgesInteractiveRoot,
  dismissPreview1AnnouncementIfPresent,
  dismissPreview1PostLoginOverlays,
  ensureBadgesIframeReady,
  isPreview1Shell,
  isPreview1AutomationAppUrl,
  PREVIEW1_AUTOMATION_HOST_RE,
  navigateToBadgesList,
  expandEventsShellMenu,
  PREVIEW1_EVENTS_LIST_PATH,
  PREVIEW1_HOME_PATH,
} from './badgesAppHost';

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
    this.username = page
      .getByRole('textbox', { name: 'Username' })
      .or(page.locator('input[name="Username"], input#Username'))
      .first();
    this.passwordLegacy = page
      .getByPlaceholder('Enter Password')
      .or(page.locator('input[type="password"]'))
      .first();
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
    this.badgeTemplatesHeading = badgesInteractiveRoot(page).getByRole('heading', {
      name: 'Badge templates',
      level: 1,
    });
  }

  private async submitPreview1LegacyLogin(username: string, password: string) {
    await expect(this.username).toBeVisible({ timeout: 120_000 });
    await this.username.fill(username);
    await this.passwordLegacy.fill(password);
    await this.loginButtonLegacy.click();
    await this.page.waitForURL(PREVIEW1_AUTOMATION_HOST_RE, { timeout: 120_000 });
    await this.page.waitForLoadState('domcontentloaded');
    await expect.poll(() => this.isPreview1AppShellReady(), { timeout: 120_000 }).toBe(true);
    await dismissPreview1PostLoginOverlays(this.page);
  }

  /** Preview 1 shell is usable (not an empty bootstrap / chat-only page). */
  private async isPreview1AppShellReady() {
    if (
      await this.page
        .getByRole('link', { name: /Events|All Events/i })
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      return true;
    }
    if (await this.page.locator('a').filter({ hasText: 'event' }).first().isVisible().catch(() => false)) {
      return true;
    }
    return this.signOutButton.isVisible().catch(() => false);
  }

  private async isPreview1LoggedIn() {
    if (!isPreview1AutomationAppUrl(this.page.url())) return false;
    if (await this.isLegacyEngagifiiLoginForm()) return false;
    return this.isPreview1AppShellReady();
  }

  private async isLegacyEngagifiiLoginForm() {
    if (/azurewebsites\.net/i.test(this.page.url())) {
      return this.username.isVisible({ timeout: 5000 }).catch(() => false);
    }
    const userVisible = await this.username.isVisible({ timeout: 3000 }).catch(() => false);
    if (!userVisible) return false;
    return (
      (await this.loginButtonLegacy.isVisible().catch(() => false)) ||
      (await this.page.getByRole('heading', { name: /Login to your Engagifii/i }).isVisible().catch(() => false))
    );
  }

  /** After `/pages/home`, wait for OIDC redirect to identity or for the app shell to render. */
  private async waitForPreview1LoginOrShell(timeoutMs = 120_000) {
    const loginUrl = /azurewebsites\.net|\/Account\/Login/i;
    try {
      await this.page.waitForURL(loginUrl, { timeout: timeoutMs });
      return 'login' as const;
    } catch {
      /* stay on automation host */
    }

    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await this.isPreview1AppShellReady()) return 'shell' as const;
      if (await this.isLegacyEngagifiiLoginForm()) return 'login' as const;
      await this.page.waitForTimeout(500);
    }
    return 'unknown' as const;
  }

  private async openPreview1Entry() {
    await this.page.goto(PREVIEW1_HOME_PATH, { waitUntil: 'domcontentloaded' });
    let state = await this.waitForPreview1LoginOrShell(90_000);
    if (state === 'login' || state === 'shell') return state;

    await this.page.goto('/', { waitUntil: 'domcontentloaded' });
    state = await this.waitForPreview1LoginOrShell(90_000);
    return state;
  }

  private async isEventUpgradesLoginForm() {
    const emailVisible = await this.email.isVisible({ timeout: 5000 }).catch(() => false);
    if (!emailVisible) return false;
    return this.signInButton.isVisible().catch(() => false);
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

  /** Sign in — Preview 1 (legacy identity) or Event Upgrades (Email + workspace picker). */
  async loginViaUi(username: string, password: string) {
    if (await this.isOnWorkspacePicker()) {
      return;
    }
    if (await this.badgeTemplatesHeading.isVisible({ timeout: 2000 }).catch(() => false)) {
      return;
    }
    if (await this.isPreview1LoggedIn()) {
      return;
    }

    if (isPreview1Shell()) {
      const state = await this.openPreview1Entry();
      if (state === 'shell' || (await this.isPreview1AppShellReady())) {
        return;
      }
      if (await this.isLegacyEngagifiiLoginForm()) {
        await this.submitPreview1LegacyLogin(username, password);
        return;
      }
      throw new Error(
        `Preview 1: no identity login and app shell not ready at ${this.page.url()} (empty bootstrap?)`
      );
    }

    if (!(await this.isLegacyEngagifiiLoginForm()) && !(await this.isEventUpgradesLoginForm())) {
      await this.page.goto('/login', { waitUntil: 'domcontentloaded' });
    }

    if (await this.isLegacyEngagifiiLoginForm()) {
      await this.submitPreview1LegacyLogin(username, password);
      return;
    }

    if (await this.isEventUpgradesLoginForm()) {
      await this.submitEventUpgradesLogin(username, password);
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
    if (isPreview1Shell()) {
      await this.loginViaUi(username, password);
      await dismissPreview1PostLoginOverlays(this.page);
      await navigateToBadgesList(this.page);
      await ensureBadgesIframeReady(this.page);
      await expect(this.badgeTemplatesHeading).toBeVisible({ timeout: BADGES_IFRAME_READY_TIMEOUT });
      return;
    }

    await this.loginViaUi(username, password);
    await this.selectWorkspace(
      workspaceSlug,
      workspaceName ?? process.env.BADGES_WORKSPACE_NAME ?? 'Virginia School Boards Association'
    );
    await navigateToBadgesList(this.page);
    await expect(this.badgeTemplatesHeading).toBeVisible({ timeout: BADGES_IFRAME_READY_TIMEOUT });
  }

  async ensureLoggedIn(username: string, password: string) {
    await this.loginViaUi(username, password);
    if (isPreview1Shell()) {
      await dismissPreview1PostLoginOverlays(this.page);
    }
  }

  private async waitForPreview1EventsListReady() {
    await expect(this.page.getByRole('textbox', { name: 'Search Events' })).toBeVisible({
      timeout: 60_000,
    });
    await this.page
      .locator('tr:nth-child(2) > td > .dvCloneEvent > .text-muted')
      .first()
      .waitFor({ state: 'visible', timeout: 30_000 })
      .catch(() => {});
  }

  /** Preview 1 — sidebar **event** → **All Events** (same as registrants / B5 navigation). */
  private async openPreview1EventsListViaSidebar() {
    await dismissPreview1AnnouncementIfPresent(this.page);
    if (!(await this.page.getByRole('textbox', { name: 'Search Events' }).isVisible().catch(() => false))) {
      await expandEventsShellMenu(this.page);
      const allEvents = this.page.getByRole('link', { name: 'All Events' });
      if (await allEvents.isVisible().catch(() => false)) {
        await allEvents.click({ timeout: 60_000 });
      } else {
        await this.page.goto(PREVIEW1_EVENTS_LIST_PATH, { waitUntil: 'domcontentloaded' });
      }
    }
    await this.waitForPreview1EventsListReady();
  }

  private async waitForPreview1IdentityLoginUrl(timeoutMs = 90_000) {
    await this.page
      .waitForURL(/azurewebsites\.net|\/Account\/Login/i, { timeout: timeoutMs })
      .catch(() => {});
  }

  /** Preview 1 — OIDC session; banner Sign out is often absent. */
  private async preview1SignOut() {
    if (await this.signOutButton.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await this.signOutButton.click();
      await this.waitForPreview1IdentityLoginUrl(60_000);
      if (await this.isLegacyEngagifiiLoginForm()) return;
    }
    await this.page.context().clearCookies();
    await this.page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await this.page.goto(PREVIEW1_HOME_PATH, { waitUntil: 'domcontentloaded' });
    await this.waitForPreview1IdentityLoginUrl(60_000);
    if (await this.isLegacyEngagifiiLoginForm()) return;
    await this.page.goto('/', { waitUntil: 'domcontentloaded' });
    await this.waitForPreview1IdentityLoginUrl(60_000);
  }

  private async ensurePreview1LegacyLoginForm() {
    if (await this.isLegacyEngagifiiLoginForm()) return;
    if (await this.isPreview1AppShellReady()) {
      await this.preview1SignOut();
    }
    let state = await this.openPreview1Entry();
    if (state === 'shell' && !(await this.isLegacyEngagifiiLoginForm())) {
      await this.preview1SignOut();
      state = await this.openPreview1Entry();
    }
    await expect
      .poll(async () => this.isLegacyEngagifiiLoginForm(), { timeout: 90_000, intervals: [500, 1000] })
      .toBe(true);
  }

  private async preview1LoginAsUser(username: string, password: string) {
    await this.ensurePreview1LegacyLoginForm();
    await this.submitPreview1LegacyLogin(username, password);
    await expect.poll(async () => this.isPreview1AppShellReady(), { timeout: 120_000 }).toBe(true);
  }

  /** B6 — leave workspace session and return to Event Upgrades login or workspace picker. */
  async signOut() {
    if (isPreview1Shell()) {
      await this.preview1SignOut();
      return;
    }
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
    if (isPreview1Shell()) {
      await this.preview1LoginAsUser(username, password);
      await this.openPreview1EventsListViaSidebar();
      return;
    }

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
    if (isPreview1Shell()) {
      await this.preview1LoginAsUser(username, password);
      await this.openPreview1EventsListViaSidebar();
      return;
    }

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
