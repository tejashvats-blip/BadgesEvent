import { expect, Locator, Page } from '@playwright/test';

const CLICK_TIMEOUT = 30_000;
const REGISTRANTS_LOAD_TIMEOUT = 120_000;

export class EventRegistrantsPage {
  readonly page: Page;
  readonly searchEvents: Locator;

  constructor(page: Page) {
    this.page = page;
    this.searchEvents = page.getByRole('textbox', { name: /search events/i });
  }

  async gotoEventsList() {
    await this.page.goto('/events?text=&page=1&pageSize=10');
    await expect(this.searchEvents).toBeVisible({ timeout: 60_000 });
  }

  async searchEventsList(query: string) {
    await this.gotoEventsList();
    await this.searchEvents.fill(query);
    await this.searchEvents.press('Enter');
    await expect(this.page.locator('tr, [role="row"]').filter({ hasText: query }).first()).toBeVisible({
      timeout: 60_000,
    });
  }

  /** Plan B B2.5.7 — Events list → **Registrants** on the event row (or event detail tab). */
  async openRegistrantsForEvent(search: string, rowMatch?: string) {
    const match = rowMatch ?? search;
    await this.searchEventsList(search);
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
    await expect(this.page.getByRole('textbox', { name: /Search by name or email/i })).toBeVisible({
      timeout: 60_000,
    });
  }

  async searchAndOpenEvent(query: string) {
    await this.searchEventsList(query);
    await this.page.getByRole('link', { name: new RegExp(query, 'i') }).first().click({ timeout: CLICK_TIMEOUT });
  }

  async openRegistrantsTab() {
    await this.page.getByRole('link', { name: /registrants/i }).click({ timeout: CLICK_TIMEOUT });
  }

  /** Radix `button[role=checkbox]` — click, Space, then center mouse if state stuck. */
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

  /** Header `<th>` select-all — enables Generate Badges (N) on the toolbar. */
  registrantsSelectAllCheckbox() {
    return this.page.locator('thead').getByRole('checkbox', { name: 'Select all', exact: true });
  }

  private registrantRowCheckboxes() {
    return this.page.locator('tbody tr').getByRole('checkbox');
  }

  /** Registrant rows load async — skeleton `tbody tr` appears before row checkboxes. */
  private async waitForRegistrantsTableLoaded() {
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

  private async toolbarShowsGenerateBadgesWithSelection() {
    return this.generateBadgesToolbarButton()
      .isVisible()
      .catch(() => false);
  }

  async selectFirstRegistrant() {
    await this.waitForRegistrantsTableLoaded();
    const rowCheckbox = this.page
      .getByRole('row')
      .filter({ has: this.page.getByRole('link') })
      .first()
      .getByRole('checkbox');
    if (await rowCheckbox.isVisible().catch(() => false)) {
      await this.ensureRoleCheckboxChecked(rowCheckbox);
    } else {
      await this.ensureRoleCheckboxChecked(
        this.page.getByRole('checkbox', { name: /^Select /i }).first()
      );
    }
    await expect(this.page.getByText(/\d+ selected/i).first()).toBeVisible({ timeout: 30_000 });
    await expect(this.generateBadgesToolbarButton()).toBeVisible({ timeout: 30_000 });
  }

  /** B6.1.4 — tick the first N registrants (no Generate Badges expectation). */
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
    await expect(this.page.getByText(/\d+ selected/i).first()).toBeVisible({ timeout: 30_000 });
  }

  async expectGenerateBadgesToolbarHidden() {
    await expect(this.generateBadgesToolbarButton()).toBeHidden({ timeout: 15_000 });
    await expect(this.page.getByRole('button', { name: /print badge/i })).toBeHidden();
  }

  async expectGenerateBadgesToolbarVisible() {
    await expect(this.generateBadgesToolbarButton()).toBeVisible({ timeout: 30_000 });
  }

  /** B5.2 — select every registrant on the current page. */
  async selectAllOnCurrentPage() {
    await this.waitForRegistrantsTableLoaded();

    const selectAll = this.registrantsSelectAllCheckbox();
    await selectAll.scrollIntoViewIfNeeded();
    await this.page
      .locator('thead th')
      .filter({ has: selectAll })
      .click({ timeout: CLICK_TIMEOUT })
      .catch(() => {});
    await this.clickRadixCheckbox(selectAll);

    if (!(await this.toolbarShowsGenerateBadgesWithSelection())) {
      const rowChecks = this.registrantRowCheckboxes();
      const count = await rowChecks.count();
      expect(count).toBeGreaterThan(0);
      for (let i = 0; i < count; i++) {
        await this.clickRadixCheckbox(rowChecks.nth(i));
      }
    }

    await expect(this.generateBadgesToolbarButton()).toBeVisible({ timeout: 30_000 });
    await expect(this.page.getByText(/\d+ selected/i).first()).toBeVisible({ timeout: 30_000 });
  }

  async expectRegistrantsForEvent(eventTitle: string) {
    await expect(this.page.getByRole('heading', { level: 1, name: new RegExp(eventTitle, 'i') })).toBeVisible({
      timeout: 60_000,
    });
    await expect(this.page.getByRole('textbox', { name: /Search by name or email/i })).toBeVisible();
  }

  selectedCountFromToolbar(): Locator {
    return this.generateBadgesToolbarButton();
  }

  async expectGenerateBadgesModalOpen(selectedCount: number) {
    await expect(this.page.getByRole('heading', { name: 'Generate badges', level: 2 })).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      this.page.getByText(new RegExp(`${selectedCount} people selected`, 'i'))
    ).toBeVisible();
    await expect(this.page.getByText(/Pick the template and the sheet options/i)).toBeVisible();
  }

  /** B5.3 — Avery stock line under the modal preview (matches template label stock). */
  async expectGenerateModalLabelStockSummary(stockCode: string, badgeCount: number) {
    const summaryLine = this.page
      .locator('p.text-xs.text-muted-foreground')
      .filter({ hasText: new RegExp(`Avery ${stockCode}`, 'i') });
    await expect(summaryLine.first()).toBeVisible({ timeout: 30_000 });
    await expect(summaryLine.first()).toContainText(new RegExp(`${badgeCount}\\s+badge`, 'i'));
    await expect(
      this.page.getByRole('button', { name: new RegExp(`Generate ${badgeCount} badges?`, 'i') })
    ).toBeVisible({ timeout: 30_000 });
  }

  async expectGenerateModalShowsPreviewRegistrant(namePattern: RegExp) {
    await expect(this.page.getByText(/Shown for .+, from the registration list/i)).toBeVisible({
      timeout: 30_000,
    });
    await expect(this.page.getByText(namePattern).first()).toBeVisible();
  }

  /** B5.4 — sheet options and print order. */
  async setGenerateModalSortBy(value: 'lastFirst' | 'firstName' | 'lastName' | 'organization' | 'personType' | 'title' | 'registrationNumber') {
    await this.page.getByRole('combobox', { name: 'Sort badges by' }).selectOption(value);
  }

  async setGenerateModalGroupBy(value: 'none' | 'organization' | 'personType') {
    await this.page.getByRole('combobox', { name: 'Group badges by' }).selectOption(value);
  }

  async toggleGenerateModalPerforationLines() {
    await this.page.getByRole('checkbox', { name: /Perforation lines/i }).click({ timeout: CLICK_TIMEOUT });
  }

  async confirmGenerateBadgesPdfDownload() {
    const confirm = this.page.getByRole('button', { name: /Generate \d+ badge/i });
    await expect(confirm).toBeVisible({ timeout: CLICK_TIMEOUT });
    const downloadPromise = this.page.waitForEvent('download', { timeout: 180_000 });
    await confirm.click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('button', { name: /Generating badges/i })).toBeVisible({
      timeout: 30_000,
    });
    return downloadPromise;
  }

  /** Toolbar label includes count after selection, e.g. `Generate Badges (10)`. */
  generateBadgesToolbarButton() {
    return this.page.getByRole('button', { name: /^Generate badges?\s*(\(\d+\))?$/i });
  }

  async openGenerateBadgesModal() {
    const btn = this.generateBadgesToolbarButton();
    await expect(btn).toBeVisible({ timeout: CLICK_TIMEOUT });
    await btn.click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByText(/Pick the template and the sheet options/i)).toBeVisible({
      timeout: 30_000,
    });
  }

  async selectTemplateInGenerateBadgesModal(templateName: string) {
    const escaped = templateName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const radio = this.page.getByRole('radio', { name: new RegExp(escaped, 'i') }).first();
    await expect(radio).toBeVisible({ timeout: CLICK_TIMEOUT });
    await radio.check({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('button', { name: /Generate \d+ badge/i })).toBeVisible({
      timeout: 30_000,
    });
  }

  /** B2.5.7 — modal → **Generate N badge** → **Generating badges…** → PDF download. */
  async generateBadgesForSelection(templateName: string) {
    await this.openGenerateBadgesModal();
    await this.selectTemplateInGenerateBadgesModal(templateName);

    const confirm = this.page.getByRole('button', { name: /Generate \d+ badge/i });
    await expect(confirm).toBeVisible();
    const downloadPromise = this.page.waitForEvent('download', { timeout: 180_000 });
    await confirm.click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('button', { name: /Generating badges/i })).toBeVisible({
      timeout: 30_000,
    });
    return downloadPromise;
  }
}
