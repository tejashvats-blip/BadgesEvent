import { expect, Locator, Page } from '@playwright/test';

const CLICK_TIMEOUT = 30_000;

export class BadgeTemplatesPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly newTemplateButton: Locator;
  readonly filterAll: Locator;
  readonly filterEvents: Locator;
  readonly filterClasses: Locator;
  readonly filterDefault: Locator;
  readonly templateCount: Locator;
  readonly sortTemplate: Locator;
  readonly sortFields: Locator;
  readonly sortLastEdited: Locator;
  readonly searchToggle: Locator;
  readonly searchInput: Locator;
  readonly filterAppliesTo: Locator;
  readonly columnsButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByRole('heading', { name: 'Badge templates', level: 1 });
    this.newTemplateButton = page.getByRole('button', { name: 'New template' });
    this.filterAll = page.getByRole('button', { name: 'All', exact: true });
    this.filterEvents = page.getByRole('button', { name: 'Events', exact: true });
    this.filterClasses = page.getByRole('button', { name: 'Classes', exact: true });
    this.filterDefault = page.getByRole('button', { name: 'Default', exact: true });
    this.templateCount = page.getByText(/\d+ of \d+ templates|\d+ templates/i);
    this.sortTemplate = page.getByRole('button', { name: 'Template', exact: true });
    this.sortFields = page.getByRole('button', { name: 'Fields', exact: true });
    this.sortLastEdited = page.getByRole('button', { name: 'Last edited', exact: true });
    this.searchToggle = page.getByRole('button', { name: 'Search templates' });
    this.searchInput = page.getByRole('textbox', { name: 'Search templates' });
    this.filterAppliesTo = page.getByRole('button', { name: 'Filter Applies to' });
    this.columnsButton = page.getByRole('button', { name: 'Columns' });
  }

  async goto() {
    await this.page.setViewportSize({ width: 1440, height: 900 });
    await this.page.goto('/badges');
    await expect(this.heading).toBeVisible({ timeout: 60_000 });
    await expect(this.sortTemplate).toBeVisible({ timeout: 30_000 });
  }

  sidebarBadgeTemplatesLink() {
    return this.page.locator('a[data-sidebar="menu-button"][href="/badges"]');
  }

  async openFromSidebar() {
    await this.page.setViewportSize({ width: 1440, height: 900 });

    if (
      (await this.heading.isVisible().catch(() => false)) &&
      (await this.sortTemplate.isVisible().catch(() => false))
    ) {
      return;
    }

    await this.ensureSidebarExpanded();
    const link = this.sidebarBadgeTemplatesLink();
    await expect(link).toBeVisible({ timeout: CLICK_TIMEOUT });
    await link.click({ timeout: CLICK_TIMEOUT });
    await expect(this.heading).toBeVisible({ timeout: 60_000 });
    await expect(this.sortTemplate).toBeVisible({ timeout: 30_000 });
  }

  private async ensureSidebarExpanded() {
    const toggle = this.page.getByRole('button', { name: 'Toggle Sidebar' });
    const link = this.sidebarBadgeTemplatesLink();
    if (!(await link.isVisible().catch(() => false))) {
      await toggle.click({ timeout: CLICK_TIMEOUT }).catch(() => {});
    }
  }

  /** B6.1.2 — Events section must not expose Badge templates. */
  async expectNoBadgeTemplatesInSidebar() {
    await this.page.setViewportSize({ width: 1440, height: 900 });
    await this.ensureSidebarExpanded();
    await expect(this.sidebarBadgeTemplatesLink()).toBeHidden();
    await expect(this.page.getByRole('link', { name: /^Badge templates$/i })).toBeHidden();
  }

  /** B6.1.5 — admin sidebar entry returns. */
  async expectBadgeTemplatesInSidebar() {
    await this.page.setViewportSize({ width: 1440, height: 900 });
    await this.ensureSidebarExpanded();
    await expect(this.sidebarBadgeTemplatesLink()).toBeVisible({ timeout: CLICK_TIMEOUT });
  }

  /** B6.1.3 — direct `/badges` must not show the templates list or New template. */
  async expectBadgesListInaccessible() {
    await this.page.setViewportSize({ width: 1440, height: 900 });
    await this.page.goto('/badges', { waitUntil: 'domcontentloaded' });
    const listOpen =
      (await this.heading.isVisible().catch(() => false)) &&
      (await this.sortTemplate.isVisible().catch(() => false));
    expect(listOpen).toBe(false);
    await expect(this.newTemplateButton).toBeHidden();
  }

  rowLink(templateName: string, appliesToText?: RegExp) {
    const name = escapeRegExp(templateName);
    const rows = this.page.getByRole('link', {
      name: new RegExp(`Actions for ${name}\\s+${name}\\b`, 'i'),
    });
    if (appliesToText) {
      return rows.filter({ hasText: appliesToText }).first();
    }
    return rows.first();
  }

  actionsMenu(templateName: string) {
    // Exact label — case-insensitive regex also matched "Uat badge1s" for "UAT Badge".
    return this.page.getByRole('button', {
      name: `Actions for ${templateName}`,
      exact: true,
    });
  }

  async openActionsMenu(templateName: string) {
    const menu = this.actionsMenu(templateName);
    await expect(menu).toBeVisible({ timeout: CLICK_TIMEOUT });
    await menu.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });
    await menu.click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('menuitem', { name: 'Edit' })).toBeVisible({ timeout: CLICK_TIMEOUT });
  }

  async closeActionsMenu() {
    await this.page.keyboard.press('Escape');
  }

  async openDesigner(templateName: string, appliesToText?: RegExp) {
    const row = this.rowLink(templateName, appliesToText);
    await expect(row).toBeVisible({ timeout: CLICK_TIMEOUT });
    await row.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });
    await row.click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('button', { name: 'Edit', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
      { timeout: CLICK_TIMEOUT }
    );
    await expect(this.page.getByText(/All changes saved|Saving…/i)).toBeVisible({ timeout: 120_000 });
  }

  rowLinkByPartial(namePart: string | RegExp) {
    const pattern = typeof namePart === 'string' ? new RegExp(escapeRegExp(namePart), 'i') : namePart;
    return this.page.getByRole('link', { name: pattern }).first();
  }

  async openDesignerByPartial(namePart: string | RegExp) {
    const row = this.rowLinkByPartial(namePart);
    await expect(row).toBeVisible({ timeout: CLICK_TIMEOUT });
    await row.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });
    await row.click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('button', { name: 'Edit', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
      { timeout: CLICK_TIMEOUT }
    );
    await expect(this.page.getByText(/All changes saved|Saving…/i)).toBeVisible({ timeout: 120_000 });
  }

  async expectListShell() {
    await expect(this.newTemplateButton).toBeVisible();
    await expect(this.filterAll).toBeVisible();
    await expect(this.filterEvents).toBeVisible();
    await expect(this.filterClasses).toBeVisible();
    await expect(this.filterDefault).toBeVisible();
    await expect(this.sortTemplate).toBeVisible();
    await expect(this.filterAppliesTo).toBeVisible();
    await expect(this.columnsButton).toBeVisible();
  }

  async expectDefaultBadgeRow() {
    await expect(
      this.page.getByText('Default · anything without a closer match').first()
    ).toBeVisible();
  }

  async searchTemplates(query: string, expectRowName?: string) {
    await this.searchToggle.click({ timeout: CLICK_TIMEOUT });
    await this.searchInput.fill(query);
    await this.searchInput.press('Enter');
    if (expectRowName) {
      await expect(this.rowLink(expectRowName)).toBeVisible({ timeout: CLICK_TIMEOUT });
    }
    await expect(this.page.getByText(/\d+ of \d+ templates|\d+ templates/i)).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
  }

  async filterByWorkspaceDefault() {
    await this.filterAppliesTo.click({ timeout: CLICK_TIMEOUT });
    await this.page.getByRole('checkbox', { name: /Workspace default/i }).check({ timeout: CLICK_TIMEOUT });
    await this.page.getByRole('button', { name: 'Apply' }).click({ timeout: CLICK_TIMEOUT });
    await expect(this.rowLink('UAT Badge')).toBeVisible({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByText('Default · anything without a closer match').first()).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
  }

  async clearAppliesToFilter() {
    await this.filterAppliesTo.click({ timeout: CLICK_TIMEOUT });
    await this.page.getByRole('button', { name: 'Clear' }).click({ timeout: CLICK_TIMEOUT });
  }

  async clearSearch() {
    const clear = this.page.getByRole('button', { name: /clear|×/i });
    if (await clear.isVisible().catch(() => false)) {
      await clear.click({ timeout: CLICK_TIMEOUT });
    }
  }

  async toggleColumnVisibility(columnLabel: 'Fields', visible: boolean) {
    await this.columnsButton.click({ timeout: CLICK_TIMEOUT });
    const item = this.page.getByRole('menuitemcheckbox', { name: columnLabel }).or(
      this.page.getByRole('checkbox', { name: columnLabel })
    );
    const checked = await item.isChecked().catch(() => visible);
    if (checked !== visible) {
      await item.click({ timeout: CLICK_TIMEOUT });
    }
    await this.page.keyboard.press('Escape');
  }
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
