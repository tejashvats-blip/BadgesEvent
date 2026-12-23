import { expect, Locator, Page } from '@playwright/test';
import {
  dismissGenerateBadgesTourIfPresent,
  ensureGenerateBadgesIframeReady,
  expandEventsShellMenu,
  generateBadgesModalRoot,
  isPreview1Shell,
  PREVIEW1_EVENTS_LIST_PATH,
  PREVIEW1_GENERATE_IFRAME,
  type BadgesInteractiveRoot,
} from './badgesAppHost';

const CLICK_TIMEOUT = 30_000;
const REGISTRANTS_LOAD_TIMEOUT = 120_000;
/** B5 deep link — wait for event detail / registrants before next path or list fallback. */
const B5_EVENT_ID_NAV_READY_MS = 60_000;
/** Preview 1 events list search — row link after filter. */
const SHELL_EVENTS_SEARCH_LINK_TIMEOUT = 120_000;
const SHELL_GENERATE_BADGES_OPEN_RETRIES = 3;

function logParticipants(step: string, detail?: Record<string, unknown>) {
  const suffix = detail ? ` — ${JSON.stringify(detail)}` : '';
  console.log(`[badges-participants] ${step}${suffix}`);
}

export class EventRegistrantsPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  private shellSearchEvents() {
    return this.page.getByRole('textbox', { name: 'Search Events' });
  }

  private upgradesSearchEvents() {
    return this.page.getByRole('textbox', { name: /search events/i });
  }

  searchEventsInput() {
    return isPreview1Shell() ? this.shellSearchEvents() : this.upgradesSearchEvents();
  }

  private modalRoot(): BadgesInteractiveRoot {
    return generateBadgesModalRoot(this.page);
  }

  async gotoEventsList() {
    if (isPreview1Shell()) {
      if (!(await this.shellSearchEvents().isVisible().catch(() => false))) {
        await this.page.goto(PREVIEW1_EVENTS_LIST_PATH, { waitUntil: 'domcontentloaded' });
      }
      if (!(await this.shellSearchEvents().isVisible().catch(() => false))) {
        await expandEventsShellMenu(this.page);
        const allEvents = this.page.getByRole('link', { name: 'All Events' });
        if (await allEvents.isVisible().catch(() => false)) {
          await allEvents.click({ timeout: CLICK_TIMEOUT });
        }
      }
      await this.waitForShellEventsListReady();
      return;
    }
    await this.page.goto('/events?text=&page=1&pageSize=10');
    await expect(this.upgradesSearchEvents()).toBeVisible({ timeout: 60_000 });
  }

  /** Preview 1 — wait until the events grid has real rows (codegen: clone-event muted cell). */
  private async waitForShellEventsListReady() {
    await expect(this.shellSearchEvents()).toBeVisible({ timeout: 60_000 });
    await this.page
      .locator('tr:nth-child(2) > td > .dvCloneEvent > .text-muted')
      .first()
      .waitFor({ state: 'visible', timeout: 30_000 })
      .catch(() => {});
  }

  private shellEventsSearchSubmit() {
    return this.page.locator('#rowHead').getByRole('link').filter({ hasText: /^$/ });
  }

  private shellEventLinkPrefix(match: string) {
    return match.slice(0, Math.min(15, match.length));
  }

  /** Preview 1 — click search, fill, header search icon; return event title link. */
  private async shellSearchEventsList(query: string, match: string) {
    await this.waitForShellEventsListReady();
    const search = this.shellSearchEvents();
    await search.click({ timeout: CLICK_TIMEOUT });
    await search.fill(query);
    await this.shellEventsSearchSubmit().click({ timeout: CLICK_TIMEOUT });
    const prefix = this.shellEventLinkPrefix(match);
    const eventLink = this.page
      .getByRole('link', { name: new RegExp(`^${escapeRegExp(prefix)}`, 'i') })
      .first();
    await expect(eventLink).toBeVisible({ timeout: SHELL_EVENTS_SEARCH_LINK_TIMEOUT });
    return eventLink;
  }

  private async submitEventsSearch(search: Locator) {
    await search.press('Enter');
  }

  async searchEventsList(query: string, rowMatch?: string) {
    const match = rowMatch ?? query;
    await this.gotoEventsList();
    if (isPreview1Shell()) {
      await this.shellSearchEventsList(query, match);
      return;
    }
    const search = this.searchEventsInput();
    await search.fill(query);
    await this.submitEventsSearch(search);
    await expect(this.page.locator('tbody tr').filter({ hasText: match }).first()).toBeVisible({
      timeout: 60_000,
    });
  }

  async openRegistrantsForEvent(search: string, rowMatch?: string) {
    const match = rowMatch ?? search;
    await this.gotoEventsList();
    if (isPreview1Shell()) {
      const eventLink = await this.shellSearchEventsList(search, match);
      await eventLink.click({ timeout: CLICK_TIMEOUT });
      await this.waitForShellEventDetailReady();
      await this.page.getByText('Participants').click({ timeout: CLICK_TIMEOUT });
      await this.waitForRegistrantsTableLoaded();
      return;
    }
    await this.searchEventsList(search, match);

    const eventRow = this.page.locator('tr, [role="row"]').filter({ hasText: match }).first();
    await expect(eventRow).toBeVisible({ timeout: 60_000 });

    const registrantsBtn = eventRow.getByRole('button', { name: 'Registrants', exact: true });
    const registrantsLink = eventRow.getByRole('link', { name: 'Registrants', exact: true });
    if (await registrantsBtn.isVisible().catch(() => false)) {
      await registrantsBtn.click({ timeout: CLICK_TIMEOUT });
    } else if (await registrantsLink.isVisible().catch(() => false)) {
      await registrantsLink.click({ timeout: CLICK_TIMEOUT });
    } else {
      await this.page.getByRole('link', { name: 'Registrants' }).first().click({ timeout: CLICK_TIMEOUT });
    }
    await this.waitForRegistrantsTableLoaded();
  }

  /** B5 — optional deep link by event id on Preview 1 shell, then Participants; falls back to events search. */
  async openRegistrantsForB5Event(options: { name: string; search?: string; eventId?: string }) {
    const search = options.search ?? options.name;
    const match = options.name;

    if (isPreview1Shell() && options.eventId?.trim()) {
      const id = options.eventId.trim();
      const registrantsPath = `/pages/events/${id}/registrants`;
      logParticipants('open B5 event by id', { path: registrantsPath });
      await this.page.goto(registrantsPath, { waitUntil: 'domcontentloaded' });
      const registrantsReady = await this.shellParticipantsReadyMarker()
        .isVisible({ timeout: B5_EVENT_ID_NAV_READY_MS })
        .catch(() => false);
      if (registrantsReady) {
        await this.waitForRegistrantsTableLoaded();
        return;
      }

      const candidatePaths = [
        `/pages/events/eventdetails/${id}`,
        `/pages/events/eventdetail/${id}`,
        `/pages/events/general/${id}`,
      ];
      for (const path of candidatePaths) {
        logParticipants('open B5 event by id', { path });
        await this.page.goto(path, { waitUntil: 'domcontentloaded' });
        const detailReady = await this.page
          .getByText(/Event Type:/i)
          .first()
          .isVisible({ timeout: B5_EVENT_ID_NAV_READY_MS })
          .catch(() => false);
        if (!detailReady) continue;
        await this.page.getByText('Participants').click({ timeout: CLICK_TIMEOUT });
        await this.waitForRegistrantsTableLoaded();
        return;
      }
      logParticipants('open B5 by id — fallback to events search', { eventId: id });
      await this.page.waitForTimeout(B5_EVENT_ID_NAV_READY_MS);
    }

    await this.openRegistrantsForEvent(search, match);
  }

  async searchAndOpenEvent(query: string) {
    await this.searchEventsList(query);
    await this.page.getByRole('link', { name: new RegExp(query, 'i') }).first().click({ timeout: CLICK_TIMEOUT });
  }

  async openRegistrantsTab() {
    if (isPreview1Shell()) {
      await this.page.getByRole('listitem').filter({ hasText: 'Participants' }).click({ timeout: CLICK_TIMEOUT });
      return;
    }
    await this.page.getByRole('link', { name: /registrants/i }).click({ timeout: CLICK_TIMEOUT });
  }

  private async clickRadixCheckbox(checkbox: Locator) {
    await expect(checkbox).toBeVisible({ timeout: CLICK_TIMEOUT });
    await checkbox.scrollIntoViewIfNeeded();
    if (await checkbox.isChecked().catch(() => false)) {
      return;
    }
    await checkbox.click({ timeout: CLICK_TIMEOUT }).catch(() => {});
    if (await checkbox.isChecked().catch(() => false)) {
      return;
    }
    await checkbox.focus();
    await this.page.keyboard.press('Space');
    if (await checkbox.isChecked().catch(() => false)) {
      return;
    }
    const box = await checkbox.boundingBox();
    if (box) {
      await this.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    }
  }

  private async ensureRoleCheckboxChecked(checkbox: Locator) {
    await this.clickRadixCheckbox(checkbox);
    await expect(checkbox).toBeChecked({ timeout: CLICK_TIMEOUT });
  }

  registrantsSelectAllCheckbox() {
    return this.page.locator('thead').getByRole('checkbox', { name: 'Select all', exact: true });
  }

  private registrantRowCheckboxes() {
    return this.page.locator('tbody tr').getByRole('checkbox');
  }

  private async waitForShellEventDetailReady() {
    await expect(this.page.getByText(/Event Type:/i).first()).toBeVisible({ timeout: 60_000 });
    await expect(this.page.getByRole('listitem').filter({ hasText: 'Participants' })).toBeVisible({
      timeout: 60_000,
    });
  }

  private firstParticipantDataRow() {
    return this.page.locator('table tbody tr').filter({
      has: this.page.locator('td').nth(2).getByRole('link'),
    });
  }

  private shellParticipantsReadyMarker() {
    return this.page.locator('.text-nowrap > div > .ng-star-inserted').first();
  }

  private shellSelectionBannerPattern() {
    return /\d+\s*\/\s*\d+\s+(Person|People)\s+(is|are)\s+selected|\d+\s+(Person|People)\s+selected|Person is selected/i;
  }

  private shellSelectionBanner() {
    return this.page.getByText(this.shellSelectionBannerPattern()).first();
  }

  /** Preview 1 codegen — bulk actions caret on Participants. */
  private shellCodegenDropdownToggle() {
    return this.page.locator('div > .dropdown-toggle');
  }

  private shellGenerateBadgesMenuLabel() {
    return /Generate Badges\s*\(\d+\s+Selected\)/i;
  }

  /**
   * Codegen uses getByText; a duplicate label exists on a closed Export row (hidden).
   * Only the open bulk-actions menu item is visible.
   */
  private shellCodegenGenerateBadgesMenuItem() {
    return this.page.getByText(this.shellGenerateBadgesMenuLabel()).filter({ visible: true });
  }

  /** Preview 1 — `div > .dropdown-toggle` then visible `Generate Badges (N Selected)`. */
  private async shellClickGenerateBadgesMenuItem() {
    await this.ensureParticipantsActionsBarVisible();
    const toggle = this.shellCodegenDropdownToggle().first();
    await expect(toggle).toBeVisible({ timeout: CLICK_TIMEOUT });
    logParticipants('codegen: div > .dropdown-toggle click');
    await toggle.click({ timeout: CLICK_TIMEOUT });
    const menuItem = this.shellCodegenGenerateBadgesMenuItem().first();
    await expect(menuItem).toBeVisible({ timeout: CLICK_TIMEOUT });
    return menuItem;
  }

  /** Wide grid clips the bulk-actions bar on the right — scroll it into view before dropdown clicks. */
  private async ensureParticipantsActionsBarVisible() {
    await this.page.evaluate(() => {
      const table = document.querySelector('table');
      let node = table?.parentElement ?? null;
      for (let i = 0; i < 6 && node; i++) {
        if (node.scrollWidth > node.clientWidth + 8) {
          node.scrollLeft = node.scrollWidth;
        }
        node = node.parentElement;
      }
      window.scrollTo(0, 0);
    });
    await this.shellCodegenDropdownToggle().first().scrollIntoViewIfNeeded().catch(() => {});
  }

  private async waitForRegistrantsTableLoaded() {
    if (isPreview1Shell()) {
      await expect(this.shellParticipantsReadyMarker()).toBeVisible({
        timeout: REGISTRANTS_LOAD_TIMEOUT,
      });
      const personRow = this.firstParticipantDataRow().first();
      await expect(personRow).toBeVisible({ timeout: REGISTRANTS_LOAD_TIMEOUT });
      await expect(personRow.getByRole('link').first()).toBeVisible({ timeout: REGISTRANTS_LOAD_TIMEOUT });
      return;
    }
    await expect(this.page.getByRole('textbox', { name: /Search by name or email/i })).toBeVisible({
      timeout: REGISTRANTS_LOAD_TIMEOUT,
    });
    const loading = this.page.getByText(/^Loading…$/i);
    if (await loading.isVisible().catch(() => false)) {
      await expect(loading).toBeHidden({ timeout: REGISTRANTS_LOAD_TIMEOUT });
    }
    const rowChecks = this.registrantRowCheckboxes();
    await expect(rowChecks.first()).toBeVisible({ timeout: REGISTRANTS_LOAD_TIMEOUT });
  }

  async selectFirstRegistrant() {
    logParticipants('selectFirstRegistrant: start');
    await this.waitForRegistrantsTableLoaded();
    const personRow = this.firstParticipantDataRow().first();
    await expect(personRow.getByRole('link').first()).toBeVisible({ timeout: REGISTRANTS_LOAD_TIMEOUT });
    const rowCheckbox = personRow.getByRole('checkbox').first();
    await rowCheckbox.scrollIntoViewIfNeeded();
    await rowCheckbox.check({ timeout: CLICK_TIMEOUT });
    await expect(rowCheckbox).toBeChecked({ timeout: CLICK_TIMEOUT });
    logParticipants('selectFirstRegistrant: row checkbox checked');
    await this.ensureParticipantsActionsBarVisible();
    await this.logGenerateBadgesClickTargets();
  }

  async selectFirstNRegistrants(n: number) {
    await this.waitForRegistrantsTableLoaded();
    const rowChecks = this.registrantRowCheckboxes();
    await expect
      .poll(async () => rowChecks.count(), { timeout: REGISTRANTS_LOAD_TIMEOUT })
      .toBeGreaterThanOrEqual(1);
    const available = await rowChecks.count();
    const pick = Math.min(n, available);
    expect(pick).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < pick; i++) {
      await this.clickRadixCheckbox(rowChecks.nth(i));
    }
    await this.expectSelectionVisible();
  }

  private async expectSelectionVisible() {
    if (isPreview1Shell()) {
      if (await this.shellSelectionBanner().isVisible().catch(() => false)) {
        return;
      }
      await expect(this.shellCodegenDropdownToggle().first()).toBeVisible({ timeout: 30_000 });
      const rowChecks = this.registrantRowCheckboxes();
      const checked = await rowChecks.evaluateAll((els) =>
        els.some((el) => (el as HTMLInputElement).checked)
      );
      expect(checked).toBe(true);
      return;
    }
    await expect(this.page.getByText(/\d+ selected/i).first()).toBeVisible({ timeout: 30_000 });
  }

  async expectGenerateBadgesToolbarHidden() {
    if (isPreview1Shell()) {
      await this.ensureParticipantsActionsBarVisible();
      const toggle = this.shellCodegenDropdownToggle().first();
      if (await toggle.isVisible().catch(() => false)) {
        await toggle.click({ timeout: CLICK_TIMEOUT }).catch(() => {});
        await expect(this.shellCodegenGenerateBadgesMenuItem()).toHaveCount(0);
        await this.page.keyboard.press('Escape').catch(() => {});
      }
      return;
    }
    await expect(this.generateBadgesToolbarButton()).toBeHidden({ timeout: 15_000 });
    await expect(this.page.getByRole('button', { name: /print badge/i })).toBeHidden();
    await expect(this.page.getByText(/Generate Badges/i)).toBeHidden();
  }

  async expectGenerateBadgesToolbarVisible() {
    if (isPreview1Shell()) {
      await this.expectSelectionVisible();
      await this.shellClickGenerateBadgesMenuItem();
      await this.page.keyboard.press('Escape');
      return;
    }
    await expect(this.generateBadgesToolbarButton()).toBeVisible({ timeout: 30_000 });
  }

  async expectRegistrantsForEvent(eventTitle: string) {
    if (isPreview1Shell()) {
      await expect(this.page.getByText(new RegExp(escapeRegExp(eventTitle.slice(0, 20)), 'i')).first()).toBeVisible({
        timeout: 60_000,
      });
      await expect(this.page.getByText('Participants').first()).toBeVisible();
      return;
    }
    await expect(this.page.getByRole('heading', { level: 1, name: new RegExp(eventTitle, 'i') })).toBeVisible({
      timeout: 60_000,
    });
    await expect(this.page.getByRole('textbox', { name: /Search by name or email/i })).toBeVisible();
  }

  async expectGenerateBadgesModalOpen() {
    const modal = this.modalRoot();
    await expect(modal.getByRole('heading', { name: 'Generate badges', level: 2 })).toBeVisible({
      timeout: 30_000,
    });
    await expect(modal.getByText(/\d+\s+(?:attendees?|people?)\s+selected/i).first()).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
    await expect(
      modal
        .getByText(/Pick the template and the sheet options/i)
        .or(modal.getByText(/Select a badge design/i))
        .first()
    ).toBeVisible();
  }

  async expectGenerateModalLabelStockSummary(stockCode: string, badgeCount: number) {
    const modal = this.modalRoot();
    await dismissGenerateBadgesTourIfPresent(this.page);
    const summaryLine = modal
      .locator('p.text-xs.text-muted-foreground')
      .filter({ hasText: new RegExp(`Avery ${stockCode}`, 'i') });
    await expect(summaryLine.first()).toBeVisible({ timeout: 30_000 });
    await expect(summaryLine.first()).toContainText(new RegExp(`${badgeCount}\\s+badge`, 'i'));
    const headerBtn = modal.locator('header').getByRole('button', {
      name: new RegExp(`Generate\\s+${badgeCount}\\s+badges?`, 'i'),
    });
    if (isPreview1Shell()) {
      await expect(headerBtn).toBeVisible({ timeout: 30_000 });
      return;
    }
    await expect(
      modal.getByRole('button', { name: new RegExp(`Generate ${badgeCount} badges?`, 'i') })
    ).toBeVisible({ timeout: 30_000 });
  }

  /**
   * B5.3 — Participants grid count must equal modal **Generate N** and subtitle N selected.
   * On mismatch, only assert the numeric gap (no 30–60s waits for text that the UI will never show).
   */
  async expectGenerateModalBadgeCountMatches(
    participantCount: number,
    options?: { soft?: boolean; modalCount?: number }
  ) {
    const modal = this.modalRoot();
    const assert = options?.soft ? expect.soft : expect;
    const modalCount = options?.modalCount ?? (await this.generateBadgesModalCount());
    if (modalCount === participantCount) {
      const countPattern = new RegExp(`${participantCount}\\s+(?:attendees?|people?)\\s+selected`, 'i');
      await assert(modalCount).toBe(participantCount);
      await assert(modal.getByText(countPattern).first()).toBeVisible({ timeout: CLICK_TIMEOUT });
      await assert(
        modal.locator('header').getByRole('button', {
          name: new RegExp(`Generate\\s+${participantCount}\\s+badges?`, 'i'),
        })
      ).toBeVisible({ timeout: CLICK_TIMEOUT });
      return;
    }
    await assert(modalCount).toBe(participantCount);
  }

  async expectGenerateModalShowsPreviewRegistrant(namePattern: RegExp) {
    const modal = this.modalRoot();
    await expect(
      modal
        .getByText(/Shown for .+, from the registration list/i)
        .or(modal.getByText(/from the registration list/i))
        .first()
    ).toBeVisible({ timeout: 30_000 });
    await expect(modal.getByText(namePattern).first()).toBeVisible();
  }

  async setGenerateModalSortBy(
    value: 'lastFirst' | 'firstName' | 'lastName' | 'organization' | 'personType' | 'title' | 'registrationNumber'
  ) {
    await this.modalRoot().getByRole('combobox', { name: 'Sort badges by' }).selectOption(value);
  }

  async setGenerateModalGroupBy(value: 'none' | 'organization' | 'personType') {
    await this.modalRoot()
      .getByRole('combobox', { name: 'Group badges by', exact: true })
      .selectOption(value);
  }

  async toggleGenerateModalPerforationLines() {
    await this.modalRoot()
      .getByRole('checkbox', { name: /Perforation lines/i })
      .click({ timeout: CLICK_TIMEOUT });
  }

  async expectGenerateModalSheetOptionCheckboxesVisible() {
    const modal = this.modalRoot();
    await dismissGenerateBadgesTourIfPresent(this.page);
    await expect(modal.getByRole('checkbox', { name: /Perforation lines/i })).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
    await expect(
      modal
        .getByRole('checkbox', { name: /Stock label/i })
        .or(modal.getByRole('checkbox', { name: /Show paper details/i }))
        .first()
    ).toBeVisible({ timeout: CLICK_TIMEOUT });
  }

  async expectGenerateModalGroupingVisible() {
    const modal = this.modalRoot();
    await expect(
      modal.getByRole('combobox', { name: 'Group badges by', exact: true })
    ).toHaveValue('organization', {
      timeout: CLICK_TIMEOUT,
    });
  }

  async confirmGenerateBadgesPdfDownload() {
    const modal = this.modalRoot();
    const confirm = isPreview1Shell()
      ? modal.locator('header').getByRole('button', { name: /Generate \d+ badge/i })
      : modal.getByRole('button', { name: /Generate \d+ badge/i });
    await expect(confirm).toBeVisible({ timeout: CLICK_TIMEOUT });
    const downloadPromise = this.page.waitForEvent('download', { timeout: 180_000 });
    await confirm.click({ timeout: CLICK_TIMEOUT });
    await expect(modal.getByText(/Generating badges/i)).toBeVisible({ timeout: 30_000 });
    return downloadPromise;
  }

  generateBadgesToolbarButton() {
    if (isPreview1Shell()) {
      return this.shellCodegenDropdownToggle();
    }
    return this.page.getByRole('button', { name: /^Generate badges?\s*(\(\d+\))?$/i });
  }

  private async logGenerateBadgesClickTargets() {
    const toggle = this.shellCodegenDropdownToggle();
    const toggleCount = await toggle.count().catch(() => 0);
    const box = await toggle.first().boundingBox().catch(() => null);
    const menuMatches = await this.shellCodegenGenerateBadgesMenuItem().count().catch(() => 0);
    const iframeCount = await this.page.locator(PREVIEW1_GENERATE_IFRAME).count().catch(() => 0);
    const selectionBanner = await this.page
      .getByText(/\d+\/\d+ Person is selected|Person is selected/i)
      .first()
      .isVisible()
      .catch(() => false);
    logParticipants('generate-badges click targets', {
      toggleCount,
      toggleBox: box,
      menuTextMatches: menuMatches,
      selectionBanner,
      generateIframeCount: iframeCount,
      surfaceState: await this.shellGenerateBadgesSurfaceState(),
    });
  }

  /** Preview 1 codegen order: dropdown toggle → Generate Badges (N Selected) → iframe asserts. */
  private async shellCodegenOpenGenerateBadgesIframe() {
    await this.ensureParticipantsActionsBarVisible();
    await this.logGenerateBadgesClickTargets();

    const menuItem = await this.shellClickGenerateBadgesMenuItem();
    logParticipants('codegen: Generate Badges (N Selected) click');
    await menuItem.click({ timeout: CLICK_TIMEOUT });

    await this.expectShellCodegenGenerateBadgesIframeVisible();
  }

  /** Iframe open smoke checks — tour dismissed first (overlay blocks template links). */
  private async expectShellCodegenGenerateBadgesIframeVisible() {
    await this.page.locator(PREVIEW1_GENERATE_IFRAME).waitFor({ state: 'attached', timeout: 60_000 });
    logParticipants('codegen: assert Generate badges iframe shell');
    await dismissGenerateBadgesTourIfPresent(this.page);
    const modal = this.modalRoot();
    await expect(modal.getByRole('heading', { name: 'Generate badges' })).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
    await expect(modal.locator('header').getByRole('button', { name: /Generate \d+ badge/i })).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
    logParticipants('codegen: Generate badges iframe shell ready');
  }

  /** Preview 1 — iframe preview open, or already generating after a partial open. */
  private async shellGenerateBadgesSurfaceState(): Promise<'none' | 'preview' | 'generating'> {
    if (this.page.isClosed()) {
      return 'none';
    }
    const iframe = this.page.locator(PREVIEW1_GENERATE_IFRAME);
    const iframeReady =
      (await iframe.isVisible().catch(() => false)) ||
      (await iframe.count().catch(() => 0)) > 0;
    if (!iframeReady) {
      return 'none';
    }
    const modal = this.modalRoot();
    if (await modal.getByText(/Generating badges/i).isVisible().catch(() => false)) {
      return 'generating';
    }
    const previewOpen =
      (await modal.getByRole('heading', { name: 'Generate badges' }).isVisible().catch(() => false)) ||
      (await modal.getByText('Preview').isVisible().catch(() => false)) ||
      (await modal.getByText(/Pick the template and the sheet options/i).isVisible().catch(() => false));
    return previewOpen ? 'preview' : 'none';
  }

  /** Preview 1 — single codegen pass to open the Generate badges iframe. */
  private async shellOpenGenerateBadgesMenuOnce() {
    if (this.page.isClosed()) {
      throw new Error('Page closed before Generate Badges menu could open');
    }
    logParticipants('open Generate Badges menu: start (codegen sequence)');
    await this.shellCodegenOpenGenerateBadgesIframe();
  }

  private async waitForShellGenerateBadgesSurface() {
    await expect
      .poll(async () => this.shellGenerateBadgesSurfaceState(), {
        timeout: 20_000,
        intervals: [300, 500, 800],
      })
      .toMatch(/preview|generating/);
  }

  private async openShellGenerateBadgesModalWithRetry() {
    logParticipants('open Generate badges iframe: start', {
      maxAttempts: SHELL_GENERATE_BADGES_OPEN_RETRIES,
    });
    for (let attempt = 0; attempt < SHELL_GENERATE_BADGES_OPEN_RETRIES; attempt++) {
      if (this.page.isClosed()) {
        throw new Error('Page closed before Generate badges modal opened');
      }

      const before = await this.shellGenerateBadgesSurfaceState();
      logParticipants('iframe open attempt', { attempt: attempt + 1, surfaceBefore: before });
      if (before === 'preview' || before === 'generating') {
        if (before === 'preview') {
          await ensureGenerateBadgesIframeReady(this.page);
        }
        logParticipants('Generate badges iframe already open', { surface: before });
        return;
      }

      await this.shellOpenGenerateBadgesMenuOnce().catch((err) => {
        logParticipants('shellOpenGenerateBadgesMenuOnce failed', {
          message: err instanceof Error ? err.message : String(err),
        });
      });

      try {
        await this.waitForShellGenerateBadgesSurface();
        const after = await this.shellGenerateBadgesSurfaceState();
        logParticipants('iframe surface after menu click', { surface: after });
        if (after === 'preview') {
          await ensureGenerateBadgesIframeReady(this.page);
          logParticipants('Generate badges iframe ready (heading/Preview visible)');
        }
        return;
      } catch {
        logParticipants('iframe not open yet — Escape and retry');
        await this.page.keyboard.press('Escape').catch(() => {});
      }
    }

    logParticipants('final assert: codegen Generate badges iframe');
    await this.expectShellCodegenGenerateBadgesIframeVisible();
    await ensureGenerateBadgesIframeReady(this.page);
    logParticipants('open Generate badges iframe: complete');
  }

  async openGenerateBadgesModal() {
    if (isPreview1Shell()) {
      await this.openShellGenerateBadgesModalWithRetry();
      return;
    }
    const btn = this.generateBadgesToolbarButton();
    await expect(btn).toBeVisible({ timeout: CLICK_TIMEOUT });
    await btn.click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByText(/Pick the template and the sheet options/i)).toBeVisible({
      timeout: 30_000,
    });
  }

  /** Preview 1 may pre-select the event template (**Selected for this event**). */
  async selectTemplateInGenerateBadgesModal(templateName: string) {
    await dismissGenerateBadgesTourIfPresent(this.page);
    const modal = this.modalRoot();
    const escaped = templateName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const namePattern = new RegExp(escaped, 'i');
    const generateBtn = modal.locator('header').getByRole('button', { name: /Generate \d+ badge/i });

    const preferred = modal.getByRole('radio', { name: namePattern }).first();
    const rowShowsTemplate = await modal.getByText(namePattern).first().isVisible().catch(() => false);
    const eventDefaultSelected =
      rowShowsTemplate && (await modal.getByText(/Selected for this event/i).isVisible().catch(() => false));

    if (eventDefaultSelected && (await generateBtn.isVisible().catch(() => false))) {
      return;
    }

    let radio = preferred;
    if (!(await preferred.isVisible().catch(() => false))) {
      logParticipants('generate modal: template missing — using Default badge', { templateName });
      radio = modal.getByRole('radio', { name: /Default badge/i }).first();
    }
    await expect(radio).toBeVisible({ timeout: CLICK_TIMEOUT });
    if (!(await radio.isChecked().catch(() => false))) {
      await radio.check({ timeout: CLICK_TIMEOUT });
    }
    await expect(generateBtn).toBeVisible({ timeout: 30_000 });
  }

  /** Header **Generate N badge(s)** count (Preview 1 modal may differ from Participants select-all N). */
  async generateBadgesModalCount(): Promise<number> {
    const modal = this.modalRoot();
    const headerBtn = modal.locator('header').getByRole('button', { name: /Generate \d+ badge/i });
    await expect(headerBtn).toBeVisible({ timeout: CLICK_TIMEOUT });
    const label = (await headerBtn.innerText()).trim();
    const match = label.match(/Generate\s+(\d+)\s+badges?/i);
    return match ? Number(match[1]) : 0;
  }

  async expectGenerateButtonReady() {
    const n = await this.generateBadgesModalCount();
    expect(n).toBeGreaterThan(0);
  }

  async generateBadgesForSelection(templateName: string) {
    logParticipants('generateBadgesForSelection: start', { templateName });
    await this.openGenerateBadgesModal();
    const modal = this.modalRoot();

    if ((await this.shellGenerateBadgesSurfaceState()) === 'generating') {
      const downloadPromise = this.page.waitForEvent('download', { timeout: 180_000 });
      await expect(modal.getByText(/Generating badges/i)).toBeVisible({ timeout: 30_000 });
      return downloadPromise;
    }

    await ensureGenerateBadgesIframeReady(this.page);
    logParticipants('generateBadgesForSelection: iframe ready — pick template and generate PDF');
    await this.selectTemplateInGenerateBadgesModal(templateName);

    const confirm = modal.locator('header').getByRole('button', { name: /Generate \d+ badge/i });
    await expect(confirm).toBeVisible({ timeout: CLICK_TIMEOUT });
    const downloadPromise = this.page.waitForEvent('download', { timeout: 180_000 });

    for (let attempt = 0; attempt < SHELL_GENERATE_BADGES_OPEN_RETRIES; attempt++) {
      if (await modal.getByText(/Generating badges/i).isVisible().catch(() => false)) {
        break;
      }
      await confirm.click({ timeout: CLICK_TIMEOUT });
      try {
        await expect(modal.getByText(/Generating badges/i)).toBeVisible({ timeout: 20_000 });
        break;
      } catch {
        /* retry header Generate N badge — preview iframe sometimes ignores first click */
      }
    }
    await expect(modal.getByText(/Generating badges/i)).toBeVisible({ timeout: 30_000 });
    return downloadPromise;
  }

  // --- B5 — Participants select-all export (separate from B2.5.7 / shellCodegen* helpers) ---

  private logB5Participants(step: string, detail?: Record<string, unknown>) {
    const suffix = detail ? ` — ${JSON.stringify(detail)}` : '';
    console.log(`[badges-b5-participants] ${step}${suffix}`);
  }

  private b5GenerateBadgesMenuText(selectedCount: number) {
    return new RegExp(`Generate Badges\\s*\\(${selectedCount}\\s+Selected\\)`, 'i');
  }

  /** Preview 1 select-all bar — e.g. `8/8 Person are selected.` */
  private b5SelectionBannerPattern() {
    return /\d+\s*\/\s*\d+\s+Person\s+(is|are)\s+selected/i;
  }

  private b5SelectionBanner() {
    return this.page.getByText(this.b5SelectionBannerPattern()).first();
  }

  private async b5EnsureParticipantsActionsBarVisible() {
    await this.b5SelectionBanner().scrollIntoViewIfNeeded().catch(() => {});
    await this.page.evaluate(() => {
      const table = document.querySelector('table');
      let node = table?.parentElement ?? null;
      for (let i = 0; i < 6 && node; i++) {
        if (node.scrollWidth > node.clientWidth + 8) {
          node.scrollLeft = node.scrollWidth;
        }
        node = node.parentElement;
      }
      window.scrollTo(0, 0);
    });
    await this.b5BulkDropdownToggle().scrollIntoViewIfNeeded().catch(() => {});
  }

  private b5GenerateBadgesMenuItem(selectedCount: number) {
    return this.page
      .getByText(this.b5GenerateBadgesMenuText(selectedCount))
      .filter({ visible: true })
      .first();
  }

  /** Step 2–3: `div > .dropdown-toggle` → `Generate Badges (N Selected)`. */
  private async b5ClickBulkGenerateBadgesMenu(selectedCount: number) {
    await this.b5EnsureAllParticipantsSelectedOnPage();
    await this.b5EnsureParticipantsActionsBarVisible();
    this.logB5Participants('codegen: div > .dropdown-toggle click');
    await this.b5BulkDropdownToggle().click({ timeout: CLICK_TIMEOUT });
    const menu = this.b5GenerateBadgesMenuItem(selectedCount);
    this.logB5Participants('codegen: Generate Badges (N Selected) click', { selectedCount });
    await expect(menu).toBeVisible({ timeout: CLICK_TIMEOUT });
    await menu.click({ timeout: CLICK_TIMEOUT });
  }

  /** Preview 1 Participants grid — header checkbox has no “Select all” accessible name. */
  private b5Preview1SelectAllCheckbox() {
    return this.page.locator('thead').getByRole('checkbox').first();
  }

  private b5ParticipantDataRows() {
    return this.page.locator('table tbody tr').filter({
      has: this.page.locator('td').nth(2).getByRole('link'),
    });
  }

  private b5BulkDropdownToggle() {
    return this.page.locator('div > .dropdown-toggle').first();
  }

  /** Preview 1 — Escape clears row selection; re-check header before each bulk menu open. */
  private async b5EnsureAllParticipantsSelectedOnPage() {
    const headerCheck = this.b5Preview1SelectAllCheckbox();
    await expect(headerCheck).toBeVisible({ timeout: CLICK_TIMEOUT });
    if (!(await headerCheck.isChecked().catch(() => false))) {
      await headerCheck.check({ timeout: CLICK_TIMEOUT });
    }
    await expect(headerCheck).toBeChecked({ timeout: CLICK_TIMEOUT });
  }

  private async b5CloseBulkDropdownMenu() {
    const toggle = this.b5BulkDropdownToggle();
    const menuOpen = await this.page
      .getByText(/Generate Badges\s*\(\d+\s+Selected\)/i)
      .filter({ visible: true })
      .first()
      .isVisible()
      .catch(() => false);
    if (menuOpen) {
      await toggle.click({ timeout: CLICK_TIMEOUT });
    }
    await this.b5EnsureAllParticipantsSelectedOnPage();
  }

  /**
   * B5.2 — (1) select everyone on the page, (2) dropdown-toggle, (3) assert
   * `Generate Badges (N Selected)` in the bulk menu; returns N from that label.
   */
  async b5SelectAllOnCurrentPage(): Promise<number> {
    await this.waitForRegistrantsTableLoaded();

    if (isPreview1Shell()) {
      const headerCheck = this.b5Preview1SelectAllCheckbox();
      await expect(headerCheck).toBeVisible({ timeout: CLICK_TIMEOUT });
      await headerCheck.scrollIntoViewIfNeeded();
      if (!(await headerCheck.isChecked().catch(() => false))) {
        await headerCheck.check({ timeout: CLICK_TIMEOUT });
      }
      await expect(headerCheck).toBeChecked({ timeout: CLICK_TIMEOUT });

      const dataRows = this.b5ParticipantDataRows();
      await expect(dataRows.first()).toBeVisible({ timeout: CLICK_TIMEOUT });
      const rowCount = await dataRows.count();
      expect(rowCount).toBeGreaterThan(0);
      for (let i = 0; i < rowCount; i++) {
        await expect(dataRows.nth(i).getByRole('checkbox').first()).toBeChecked({
          timeout: CLICK_TIMEOUT,
        });
      }

      await expect(this.b5SelectionBanner()).toBeVisible({ timeout: CLICK_TIMEOUT });

      await this.b5EnsureParticipantsActionsBarVisible();
      this.logB5Participants('codegen: div > .dropdown-toggle click (assert menu label)');
      await this.b5BulkDropdownToggle().click({ timeout: CLICK_TIMEOUT });
      const menuItem = this.page
        .getByText(/Generate Badges\s*\(\d+\s+Selected\)/i)
        .filter({ visible: true })
        .first();
      await expect(menuItem).toBeVisible({ timeout: CLICK_TIMEOUT });
      const label = (await menuItem.innerText()).trim();
      await this.b5CloseBulkDropdownMenu();
      const match = label.match(/\(\s*(\d+)\s+Selected\s*\)/i);
      const selectedCount = match ? Number(match[1]) : 0;
      expect(selectedCount).toBe(rowCount);
      return selectedCount;
    }

    const selectAll = this.registrantsSelectAllCheckbox();
    await expect(selectAll).toBeVisible({ timeout: CLICK_TIMEOUT });
    await this.clickRadixCheckbox(selectAll);
    await expect(selectAll).toBeChecked({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByText(/\d+ selected/i).first()).toBeVisible({ timeout: 30_000 });
    const toolbar = this.generateBadgesToolbarButton();
    await expect(toolbar).toBeVisible({ timeout: CLICK_TIMEOUT });
    const label = (await toolbar.innerText()).trim();
    const match = label.match(/\(\s*(\d+)\s*\)/) ?? label.match(/(\d+)/);
    return match ? Number(match[1]) : 0;
  }

  /** B5.3+ — after B5.2, same codegen click opens the Generate badges iframe. */
  async b5OpenGenerateBadgesModal(selectedCount: number) {
    if (isPreview1Shell()) {
      await this.b5ClickBulkGenerateBadgesMenu(selectedCount);
      this.logB5Participants('open Generate badges modal: iframe attach');
      await this.page.locator(PREVIEW1_GENERATE_IFRAME).waitFor({ state: 'attached', timeout: 60_000 });
      await dismissGenerateBadgesTourIfPresent(this.page);
      await ensureGenerateBadgesIframeReady(this.page);
      this.logB5Participants('open Generate badges modal: ready');
      return;
    }
    const btn = this.generateBadgesToolbarButton();
    await expect(btn).toBeVisible({ timeout: CLICK_TIMEOUT });
    await btn.click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByText(/Pick the template and the sheet options/i)).toBeVisible({
      timeout: 30_000,
    });
  }

  /** B5.5 — iframe header **Generate N badge(s)** (clicks the count the modal actually shows). */
  async b5ClickGenerateBadgesPdfButton(selectedCount: number) {
    const modal = this.modalRoot();
    await dismissGenerateBadgesTourIfPresent(this.page);
    const modalCount = await this.generateBadgesModalCount();
    const generate = modal.locator('header').getByRole('button', {
      name: new RegExp(`Generate\\s+${modalCount}\\s+badges?`, 'i'),
    });
    this.logB5Participants('click Generate N badges (header)', { selectedCount, modalCount });
    await expect(generate).toBeVisible({ timeout: CLICK_TIMEOUT });
    const downloadPromise = this.page.waitForEvent('download', { timeout: 180_000 });
    await generate.click({ timeout: CLICK_TIMEOUT });
    await expect(modal.getByText(/Generating badges/i)).toBeVisible({ timeout: 30_000 });
    return downloadPromise;
  }
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
