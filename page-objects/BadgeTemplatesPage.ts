import { expect, Locator, Page } from '@playwright/test';
import { badgesWorkspaceDefaultTemplateName } from './badgesEnv';
import {
  badgesInteractiveRoot,
  dismissBadgesIframeSkipTourIfPresent,
  dismissPreview1AnnouncementIfPresent,
  expandEventsShellMenu,
  isPreview1Shell,
  navigateToBadgesList,
  openBadgesViaShellSidebar,
  PREVIEW1_BADGES_SHELL_PATH,
  type BadgesInteractiveRoot,
} from './badgesAppHost';

const CLICK_TIMEOUT = 30_000;

export class BadgeTemplatesPage {
  readonly page: Page;
  readonly root: BadgesInteractiveRoot;
  readonly heading: Locator;
  readonly newTemplateButton: Locator;
  readonly filterAll: Locator;
  readonly filterEvents: Locator;
  readonly filterClasses: Locator;
  readonly filterDefault: Locator;
  readonly templateCount: Locator;
  readonly sortTemplate: Locator;
  readonly sortModifiedOn: Locator;
  readonly searchToggle: Locator;
  readonly searchInput: Locator;
  readonly filterAppliesTo: Locator;
  readonly columnsButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.root = badgesInteractiveRoot(page);
    this.heading = this.root.getByRole('heading', { name: 'Badge templates', level: 1 });
    this.newTemplateButton = this.root.getByRole('button', { name: 'New template' });
    this.filterAll = appliesToFilterPill(this.root, 'All');
    this.filterEvents = appliesToFilterPill(this.root, 'Events');
    this.filterClasses = appliesToFilterPill(this.root, 'Classes');
    this.filterDefault = appliesToFilterPill(this.root, 'Default');
    this.templateCount = this.root.getByText(/\d+ of \d+ templates|\d+ templates/i);
    this.sortTemplate = this.root.getByRole('button', { name: 'Template', exact: true });
    this.sortModifiedOn = this.root
      .getByRole('button', { name: 'Modified on', exact: true })
      .or(this.root.getByRole('button', { name: 'Last edited', exact: true }));
    this.searchToggle = this.root.getByRole('button', { name: 'Search templates' });
    this.searchInput = this.root.getByRole('textbox', { name: 'Search templates' });
    /** List table: column filter — Preview 1 uses "Filter Used for" (aria-label); legacy was "Filter Applies to". */
    this.filterAppliesTo = this.root
      .getByRole('button', { name: /^Filter Used for$/i })
      .or(this.root.getByRole('button', { name: /^Filter Applies to$/i }));
    /** Avoid "Scroll columns …"; label becomes "Columns (N hidden)" after hiding columns. */
    this.columnsButton = this.root.getByRole('button', { name: /^Columns(\s*\(\d+\s+hidden\))?$/i });
  }

  async goto() {
    await navigateToBadgesList(this.page);
    await expect(this.heading).toBeVisible({ timeout: 60_000 });
    await expect(this.sortTemplate).toBeVisible({ timeout: 30_000 });
    await this.clearSearchIfActive();
  }

  shellBadgesNavLink() {
    return this.page.getByRole('link', { name: 'Badges', exact: true });
  }

  sidebarBadgeTemplatesLink() {
    if (isPreview1Shell()) {
      return this.shellBadgesNavLink();
    }
    return this.page.locator('a[data-sidebar="menu-button"][href="/badges"]');
  }

  async openFromSidebar() {
    if (
      (await this.heading.isVisible().catch(() => false)) &&
      (await this.sortTemplate.isVisible().catch(() => false))
    ) {
      return;
    }

    if (isPreview1Shell()) {
      await openBadgesViaShellSidebar(this.page);
    } else {
      await this.ensureSidebarExpanded();
      const link = this.sidebarBadgeTemplatesLink();
      await expect(link).toBeVisible({ timeout: CLICK_TIMEOUT });
      await link.click({ timeout: CLICK_TIMEOUT });
    }
    await expect(this.heading).toBeVisible({ timeout: 60_000 });
    await expect(this.sortTemplate).toBeVisible({ timeout: 30_000 });
    await this.clearSearchIfActive();
  }

  private async ensureSidebarExpanded() {
    const toggle = this.root.getByRole('button', { name: 'Toggle Sidebar' });
    const link = this.page.locator('a[data-sidebar="menu-button"][href="/badges"]');
    if (!(await link.isVisible().catch(() => false))) {
      await toggle.click({ timeout: CLICK_TIMEOUT }).catch(() => {});
    }
  }

  /** B6.1.2 — Events section must not expose Badge templates. */
  async expectNoBadgeTemplatesInSidebar() {
    if (isPreview1Shell()) {
      await expandEventsShellMenu(this.page);
      await expect(this.shellBadgesNavLink()).toBeHidden();
      return;
    }
    await this.ensureSidebarExpanded();
    await expect(this.page.locator('a[data-sidebar="menu-button"][href="/badges"]')).toBeHidden();
    await expect(this.root.getByRole('link', { name: /^Badge templates$/i })).toBeHidden();
  }

  /** B6.1.5 — admin sidebar entry returns. */
  async expectBadgeTemplatesInSidebar() {
    if (isPreview1Shell()) {
      await expandEventsShellMenu(this.page);
      await expect(this.shellBadgesNavLink()).toBeVisible({ timeout: CLICK_TIMEOUT });
      return;
    }
    await this.ensureSidebarExpanded();
    await expect(this.page.locator('a[data-sidebar="menu-button"][href="/badges"]')).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
  }

  /** B6.1.3 — direct badges URL must not show the templates list or New template. */
  async expectBadgesListInaccessible() {
    if (isPreview1Shell()) {
      await this.page.goto(PREVIEW1_BADGES_SHELL_PATH, { waitUntil: 'domcontentloaded' });
      await expect(this.page).toHaveURL(/\/pages\/unauthorize/i, { timeout: 60_000 });
      await expect(this.page.getByText('Oops! Access Denied')).toBeVisible({ timeout: 30_000 });
      await expect(this.heading).toBeHidden();
      return;
    }

    await navigateToBadgesList(this.page);
    const listOpen =
      (await this.heading.isVisible().catch(() => false)) &&
      (await this.sortTemplate.isVisible().catch(() => false));
    expect(listOpen).toBe(false);
    await expect(this.newTemplateButton).toBeHidden();
  }

  rowLink(templateName: string, appliesToText?: RegExp) {
    const name = escapeRegExp(templateName);
    const rows = this.root
      .getByRole('link', { name: new RegExp(`Actions for ${name}`, 'i') })
      .or(this.rowLinkByPartial(templateName));
    if (appliesToText) {
      return rows.filter({ hasText: appliesToText }).first();
    }
    return rows.first();
  }

  /** All list rows for a template title (duplicate runs can leave several `(copy)` rows). */
  rowLinksForTemplate(templateName: string) {
    const name = escapeRegExp(templateName);
    return this.root.getByRole('link', { name: new RegExp(`Actions for ${name}`, 'i') });
  }

  actionsMenu(templateName: string) {
    return this.root
      .getByRole('button', {
        name: `Actions for ${templateName}`,
        exact: true,
      })
      .first();
  }

  /** Row ⋯ menu — Preview 1 label is Copy (legacy: Duplicate). */
  copyTemplateMenuItem() {
    return this.root
      .getByRole('menuitem', { name: 'Copy' })
      .or(this.root.getByRole('menuitem', { name: 'Duplicate' }));
  }

  /** Toast after copying a template from the list row menu. */
  copyTemplateSuccessToast() {
    return this.root.getByText(/(?:Copied|Duplicated) as/i);
  }

  async openActionsMenu(templateName: string) {
    await this.ensureTemplateListed(templateName);
    const menu = this.actionsMenu(templateName);
    await expect(menu).toBeVisible({ timeout: CLICK_TIMEOUT });
    await menu.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });
    await menu.click({ timeout: CLICK_TIMEOUT });
    await expect(this.root.getByRole('menuitem', { name: 'Edit' })).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
  }

  async closeActionsMenu() {
    await this.page.keyboard.press('Escape');
    await this.releaseTemplateListSearch();
  }

  /** Clear sticky list search before a new lookup (Preview 1 keeps the query pill until dismissed). */
  async prepareTemplateList() {
    await this.resetListSearchBeforeQuery();
    await this.clearSearchIfActive();
  }

  /** Drop the active template search after row/actions work on the list. */
  async releaseTemplateListSearch() {
    await this.clearSearchIfActive();
  }

  /** Search templates list so rows beyond page 1 are findable (Preview 1 paginates at 10). */
  async ensureTemplateListed(templateName: string) {
    await this.prepareTemplateList();
    await this.searchTemplates(templateListSearchQuery(templateName), templateName);
  }

  /** Filter the list for a title without asserting the row (B2.1.3 board check). */
  async filterTemplateList(templateName: string) {
    await this.prepareTemplateList();
    await this.searchTemplates(templateListSearchQuery(templateName));
  }

  private async expectTemplateRowVisible(templateName: string) {
    const row = this.rowLink(templateName);
    await expect(row).toBeVisible({ timeout: CLICK_TIMEOUT });
    return row;
  }

  private async dismissListOverlays() {
    for (let i = 0; i < 3; i++) {
      await this.page.keyboard.press('Escape');
    }
  }

  private async expectDesignerReady() {
    await expect(this.root.getByRole('button', { name: 'Edit', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
      { timeout: 120_000 }
    );
    await expect(this.root.getByText(/All changes saved|Saving…/i)).toBeVisible({ timeout: 120_000 });
  }

  /** Row ⋯ → Edit (avoids Used for / event-type popovers intercepting row clicks). */
  async openDesignerViaActionsMenu(templateName: string) {
    await this.ensureTemplateListed(templateName);
    await this.dismissListOverlays();
    await this.openActionsMenu(templateName);
    await this.root.getByRole('menuitem', { name: 'Edit' }).click({ timeout: CLICK_TIMEOUT });
    await this.expectDesignerReady();
  }

  async openDesigner(templateName: string, appliesToText?: RegExp) {
    await this.ensureTemplateListed(templateName);
    await this.dismissListOverlays();
    const row = this.rowLink(templateName, appliesToText);
    await expect(row).toBeVisible({ timeout: CLICK_TIMEOUT });
    await row.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });
    await row.click({ timeout: CLICK_TIMEOUT });
    const edit = this.root.getByRole('button', { name: 'Edit', exact: true });
    if (!(await edit.isVisible({ timeout: 8_000 }).catch(() => false))) {
      await this.openDesignerViaActionsMenu(templateName);
      return;
    }
    await this.expectDesignerReady();
  }

  rowLinkByPartial(namePart: string | RegExp) {
    const pattern = typeof namePart === 'string' ? new RegExp(escapeRegExp(namePart), 'i') : namePart;
    const byAccessibleName = this.root.getByRole('link', { name: pattern });
    const byRowText = this.root.getByRole('link').filter({ hasText: pattern });
    const byActionsLabel = this.root.getByRole('link', {
      name: new RegExp(`Actions for .*${pattern.source}`, pattern.flags.includes('i') ? 'i' : ''),
    });
    return byAccessibleName.or(byActionsLabel).or(byRowText).first();
  }

  /** Search list, then open designer by exact template title (B1 row link pattern). */
  async openDesignerByName(templateName: string) {
    await this.openDesigner(templateName);
    await this.releaseTemplateListSearch();
  }

  async openDesignerByPartial(namePart: string | RegExp, listSearch?: string) {
    await this.prepareTemplateList();
    const query =
      listSearch?.trim() ||
      (typeof namePart === 'string' ? templateListSearchQuery(namePart) : undefined);
    if (query) {
      await this.searchTemplates(query);
    }
    const row = this.rowLinkByPartial(namePart);
    await expect(row).toBeVisible({ timeout: CLICK_TIMEOUT });
    await row.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });
    await row.click({ timeout: CLICK_TIMEOUT });
    await expect(this.root.getByRole('button', { name: 'Edit', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
      { timeout: CLICK_TIMEOUT }
    );
    await expect(this.root.getByText(/All changes saved|Saving…/i)).toBeVisible({ timeout: 120_000 });
  }

  async expectListShell() {
    if (isPreview1Shell()) {
      await this.page.setViewportSize({ width: 1440, height: 900 });
      await dismissPreview1AnnouncementIfPresent(this.page);
      await dismissBadgesIframeSkipTourIfPresent(this.page);
    }
    await expect(this.newTemplateButton).toBeVisible();
    await expect(this.filterAll).toBeVisible();
    await expect(this.filterEvents).toBeVisible();
    await expect(this.filterClasses).toBeVisible();
    await expect(this.filterDefault).toBeVisible();
    await expect(this.sortTemplate).toBeVisible();
    await expect(this.filterAppliesTo).toBeVisible();
    await expect(this.columnsButton).toBeVisible();
  }

  /**
   * Applies-to pills: tab pattern uses `aria-selected`; legacy buttons used `aria-pressed`.
   */
  async expectAppliesToFilterActive(filter: Locator) {
    await expect
      .poll(async () => {
        const pressed = await filter.getAttribute('aria-pressed');
        const selected = await filter.getAttribute('aria-selected');
        const dataState = await filter.getAttribute('data-state');
        return (
          pressed === 'true' ||
          selected === 'true' ||
          dataState === 'active' ||
          dataState === 'checked'
        );
      }, { timeout: CLICK_TIMEOUT })
      .toBe(true);
  }

  async expectDefaultBadgeRow() {
    const defaultName = badgesWorkspaceDefaultTemplateName();
    await this.ensureTemplateListed(defaultName);
    const row = this.rowLink(defaultName);
    await expect(row).toBeVisible({ timeout: CLICK_TIMEOUT });
    await expect(row).toContainText(/Default/i);
    await this.releaseTemplateListSearch();
  }

  /**
   * Preview 1: dismiss chip (×), click **Badge templates** heading, then expose the search toggle.
   * Call before every new list query so stale pills do not block the magnifying glass.
   */
  private async resetListSearchBeforeQuery() {
    await expect(this.sortTemplate).toBeVisible({ timeout: CLICK_TIMEOUT });
    await this.dismissTemplateSearchChip();
    if (await this.templateSearchChipDismiss().isVisible().catch(() => false)) {
      await this.dismissTemplateSearchChip();
    }
    if (await this.searchInput.isVisible().catch(() => false)) {
      await this.page.keyboard.press('Escape');
    }
    await this.dismissTemplateSearchPanel();
    await this.ensureSearchToggleVisible();
  }

  /** Collapse inline search so the magnifying-glass toggle is clickable again (Preview 1). */
  private async dismissTemplateSearchPanel() {
    await this.heading.click({ timeout: CLICK_TIMEOUT });
    if (await this.searchToggle.isVisible().catch(() => false)) {
      return;
    }
    await this.templateCount.click({ timeout: CLICK_TIMEOUT }).catch(() => {});
    await this.heading.click({ timeout: CLICK_TIMEOUT }).catch(() => {});
  }

  private async ensureSearchToggleVisible() {
    if (await this.searchToggle.isVisible().catch(() => false)) {
      return;
    }
    if (await this.searchInput.isVisible().catch(() => false)) {
      await this.page.keyboard.press('Escape');
    }
    await this.dismissTemplateSearchPanel();
    await expect(this.searchToggle).toBeVisible({ timeout: CLICK_TIMEOUT });
  }

  /** List search string for a template title (pagination-safe; strips `(copy)`). */
  searchQueryFor(templateName: string): string {
    return templateListSearchQuery(templateName);
  }

  async searchTemplates(query: string, expectRowName?: string) {
    await this.resetListSearchBeforeQuery();
    await this.searchToggle.click({ timeout: CLICK_TIMEOUT });
    await expect(this.searchInput).toBeVisible({ timeout: CLICK_TIMEOUT });
    await this.searchInput.fill('');
    await this.searchInput.fill(query);
    await this.searchInput.press('Enter');
    if (expectRowName) {
      await this.expectTemplateRowVisible(expectRowName);
    }
    await expect(this.root.getByText(/\d+ of \d+ templates|\d+ templates/i)).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
  }

  async filterByWorkspaceDefault() {
    await this.filterAppliesTo.click({ timeout: CLICK_TIMEOUT });
    await this.root.getByRole('checkbox', { name: /Workspace default/i }).check({ timeout: CLICK_TIMEOUT });
    await this.root.getByRole('button', { name: 'Apply' }).click({ timeout: CLICK_TIMEOUT });
    const defaultName = badgesWorkspaceDefaultTemplateName();
    await this.ensureTemplateListed(defaultName);
    await expect(this.rowLink(defaultName)).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
    await expect(this.rowLink(defaultName)).toContainText(/Default/i);
    await this.releaseTemplateListSearch();
  }

  async clearAppliesToFilter() {
    await this.filterAppliesTo.click({ timeout: CLICK_TIMEOUT });
    await this.root.getByRole('button', { name: 'Clear' }).click({ timeout: CLICK_TIMEOUT });
  }

  /** @deprecated use clearSearchIfActive / releaseTemplateListSearch */
  async clearSearch() {
    await this.clearSearchIfActive();
  }

  /**
   * Preview 1 keeps a query pill (e.g. "Default badg ×") until cleared — reset before the next list step.
   */
  async clearSearchIfActive() {
    if (!(await this.sortTemplate.isVisible().catch(() => false))) {
      return;
    }

    await this.dismissTemplateSearchChip();

    if (await this.searchInput.isVisible().catch(() => false)) {
      const value = await this.searchInput.inputValue().catch(() => '');
      if (value.trim()) {
        await this.searchInput.fill('');
        await this.searchInput.press('Enter');
      }
    } else if (await this.searchToggle.isVisible().catch(() => false)) {
      await this.searchToggle.click({ timeout: CLICK_TIMEOUT }).catch(() => {});
      if (await this.searchInput.isVisible().catch(() => false)) {
        await this.searchInput.fill('');
        await this.searchInput.press('Enter');
      }
    }

    await this.page.keyboard.press('Escape');
    await this.dismissTemplateSearchChip();
    await this.dismissTemplateSearchPanel();
    await this.ensureSearchToggleVisible();
  }

  private templateSearchHeaderBand() {
    return this.sortTemplate.locator(
      'xpath=ancestor::*[self::tr or @role="row" or contains(@class,"table")][1]'
    );
  }

  /** × on the Template-column query pill (Preview 1), when a list filter is active. */
  private templateSearchChipDismiss() {
    const headerBand = this.templateSearchHeaderBand();
    return this.root
      .getByRole('button', {
        name: /Remove (?:template )?search|Clear (?:template )?search|Remove filter|Dismiss/i,
      })
      .or(headerBand.getByRole('button', { name: /^×$|Remove search|Clear search/i }))
      .or(
        headerBand
          .locator('button')
          .filter({ has: headerBand.locator('svg') })
          .filter({ hasNotText: /^Template$/i })
          .filter({ hasNotText: /^Filter (Applies to|Used for)$/i })
      )
      .first();
  }

  /** Query pill on the Template column (text + dismiss icon). */
  private async dismissTemplateSearchChip() {
    for (let attempt = 0; attempt < 3; attempt++) {
      const dismiss = this.templateSearchChipDismiss();
      if (!(await dismiss.isVisible().catch(() => false))) {
        break;
      }
      await dismiss.click({ timeout: CLICK_TIMEOUT });
      await this.page.waitForTimeout(200);
    }

    const headerBand = this.templateSearchHeaderBand();
    const chipButtons = headerBand.getByRole('button').filter({ hasNotText: /^Template$/i });
    const chipCount = await chipButtons.count().catch(() => 0);
    for (let i = 0; i < chipCount; i++) {
      const chip = chipButtons.nth(i);
      const label = ((await chip.getAttribute('aria-label')) ?? (await chip.innerText()) ?? '').trim();
      if (
        !label ||
        /^(Fields|Last edited|Modified on|Modified by|Created on|Created by|Label stock|All|Events|Classes|Default|For All|For Events|For Classes|For Default|Template|Used for|Filter|Filter Applies to|Filter Used for)$/i.test(
          label
        )
      ) {
        continue;
      }
      if (!/search|filter|remove|clear/i.test(label) && label.length > 40) {
        continue;
      }
      const innerDismiss = chip
        .getByRole('button')
        .last()
        .or(chip.locator('svg').locator('xpath=ancestor::button[1]'));
      if (await innerDismiss.first().isVisible().catch(() => false)) {
        await innerDismiss.first().click({ timeout: CLICK_TIMEOUT });
        break;
      }
    }
  }

  /** B1.2.6 — optional list column to hide/show (not frozen Template). */
  static readonly columnsToggleProbeColumn = 'Created by';

  /** Columns dialog — toggle a list column (Template is frozen; do not pass Template). */
  columnHeaderButton(columnLabel: string) {
    return this.root.getByRole('button', { name: columnLabel, exact: true });
  }

  /** Columns popover — “Find a column” search (radix dialog, not menuitemcheckbox). */
  private findColumnSearch() {
    return this.root.getByPlaceholder('Find a column');
  }

  /** Radix popover — may be dialog or unroled container around “Find a column”. */
  private columnsChooserPanel() {
    const search = this.findColumnSearch();
    return this.root
      .getByRole('dialog')
      .filter({ has: search })
      .or(
        search.locator(
          'xpath=ancestor::*[contains(normalize-space(.), "Tick to show") and .//*[@placeholder="Find a column"]][1]'
        )
      )
      .first();
  }

  /** Column row toggle — label text is often a sibling, not the checkbox accessible name. */
  private columnVisibilityToggle(columnLabel: string) {
    if (/^template$/i.test(columnLabel.trim())) {
      throw new Error('Refusing to toggle frozen Template column');
    }
    const panel = this.columnsChooserPanel();
    const label = panel.getByText(columnLabel, { exact: true });
    const row = label.locator(
      'xpath=ancestor::*[.//*[@role="checkbox"] or .//button[@aria-checked]][1]'
    );
    const namePattern = new RegExp(`^${escapeRegExp(columnLabel)}`, 'i');
    return row
      .getByRole('checkbox')
      .first()
      .or(row.locator('button[aria-checked]').first())
      .or(panel.getByRole('checkbox', { name: namePattern }))
      .or(panel.getByRole('menuitemcheckbox', { name: namePattern }))
      .or(
        label.locator(
          'xpath=preceding-sibling::*[@role="checkbox" or @aria-checked][1]'
        )
      );
  }

  private async columnToggleIsChecked(toggle: Locator): Promise<boolean> {
    const role = (await toggle.getAttribute('role').catch(() => '')) ?? '';
    if (role === 'checkbox') {
      return toggle.isChecked().catch(() => false);
    }
    const ariaChecked = await toggle.getAttribute('aria-checked');
    if (ariaChecked != null) {
      return ariaChecked === 'true';
    }
    const dataState = await toggle.getAttribute('data-state');
    if (dataState != null) {
      return dataState === 'checked';
    }
    return false;
  }

  /** Open column picker without toggling shut when it is already open. */
  async openColumnsChooser() {
    await expect(this.columnsButton).toBeVisible({ timeout: CLICK_TIMEOUT });
    const search = this.findColumnSearch();
    if (!(await search.isVisible().catch(() => false))) {
      await this.columnsButton.click({ timeout: CLICK_TIMEOUT });
    }
    await expect(search).toBeVisible({ timeout: CLICK_TIMEOUT });
  }

  async closeColumnsChooser() {
    const search = this.findColumnSearch();
    if (await search.isVisible().catch(() => false)) {
      await this.page.keyboard.press('Escape');
      await expect(search).toBeHidden({ timeout: CLICK_TIMEOUT });
    }
  }

  async toggleColumnVisibility(columnLabel: string, visible: boolean) {
    await this.openColumnsChooser();
    const search = this.findColumnSearch();
    await search.fill('');
    await search.fill(columnLabel);
    const toggle = this.columnVisibilityToggle(columnLabel);
    await expect(toggle).toBeVisible({ timeout: CLICK_TIMEOUT });
    await toggle.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });
    let checked = await this.columnToggleIsChecked(toggle);
    if (checked !== visible) {
      await toggle.click({ timeout: CLICK_TIMEOUT });
      await expect
        .poll(async () => this.columnToggleIsChecked(toggle), { timeout: CLICK_TIMEOUT })
        .toBe(visible);
    }
    await search.fill('');
    await this.closeColumnsChooser();
  }
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Applies-to row: tab names vary by build — "Events", "For Events", counts "All 13" / "Events5", etc.
 * Optional **For ** prefix matches newer copy (e.g. For Events, For Classes).
 */
function appliesToFilterPill(root: BadgesInteractiveRoot, label: string): Locator {
  const escaped = escapeRegExp(label);
  const nameStartsWithLabel = new RegExp(
    `^\\s*(?:For\\s+)?${escaped}(?=\\s|\\d|$|[^\\w])`,
    'i'
  );
  const tabByName = root.getByRole('tab', { name: nameStartsWithLabel });
  const tabsByText = root.locator('[role="tab"]').filter({ hasText: nameStartsWithLabel });
  return tabByName
    .or(tabsByText)
    .or(root.getByRole('button', { name: label, exact: true }))
    .or(root.getByRole('button', { name: `For ${label}`, exact: true }))
    .or(root.getByRole('button', { name: nameStartsWithLabel }))
    .or(root.getByRole('radio', { name: nameStartsWithLabel }))
    .or(root.locator('[role="radio"]').filter({ hasText: nameStartsWithLabel }))
    .first();
}

/** List search — long titles; strip `(copy)` so query matches the base template name. */
function templateListSearchQuery(templateName: string): string {
  const trimmed = templateName.trim();
  const base = trimmed.replace(/\s*\(copy(?:\s*\d+)?\)\s*$/i, '').trim() || trimmed;
  const maxLen = Math.min(24, base.length);
  return base.slice(0, Math.max(3, maxLen));
}
