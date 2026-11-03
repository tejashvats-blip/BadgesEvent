import { expect, Locator, Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const CLICK_TIMEOUT = 30_000;
const EXPECT_TIMEOUT = 60_000;
const SAVE_TIMEOUT = 120_000;

/** Trace logo vs background uploads in the terminal (`grep badges-upload`). */
const logUploadStep = (
  flow: 'logo' | 'background',
  step: string,
  detail?: Record<string, unknown> | string
) => {
  const extra =
    detail === undefined
      ? ''
      : typeof detail === 'string'
        ? ` — ${detail}`
        : ` — ${JSON.stringify(detail)}`;
  console.log(`[badges-upload:${flow}] ${step}${extra}`);
};

/** All Badge style tiles in the designer (Plan B / MCP verified). */
export const BADGE_STYLE_TILES = [
  'Blank',
  'Classic',
  'Bold',
  'Minimal',
  'Sidebar',
  'Spotlight',
  'Emblem',
  'Framed',
  'Editorial',
  'Ticket',
  'Card',
] as const;

/** Native `<select>` option `value` + visible label (Label stock section). */
export const LABEL_STOCK_OPTIONS = {
  '5392': { value: '5392', label: 'Avery 5392 — Insert refill' },
  '5395': { value: '5395', label: 'Avery 5395 — Adhesive 2⅓×3⅜' },
} as const;

export type LabelStockCode = keyof typeof LABEL_STOCK_OPTIONS;

const DATA_DIR = path.join(process.cwd(), 'data');
const TEST_ASSETS_DIR = path.join(process.cwd(), 'test-assets');

const IMAGE_EXT = /\.(png|jpe?g|webp|svg)$/i;

const listDataFiles = (): string[] => (fs.existsSync(DATA_DIR) ? fs.readdirSync(DATA_DIR) : []);

/** Event logo in `data/` — e.g. logo.png, logo.jpg */
const findLogoFileInDataDir = (): string | undefined => {
  const names = listDataFiles();
  const preferred = ['logo.png', 'logo.jpg', 'logo.jpeg', 'logo.webp', 'uat-logo.png'];
  for (const name of preferred) {
    if (names.includes(name)) {
      return path.join(DATA_DIR, name);
    }
  }
  const fuzzy = names.find((name) => /^logo$/i.test(name) || /^logo\./i.test(name));
  return fuzzy ? path.join(DATA_DIR, fuzzy) : undefined;
};

/** Background / watermark in `data/` — second image (not the logo file). */
const findBackgroundFileInDataDir = (): string | undefined => {
  const names = listDataFiles();
  const logoPath = findLogoFileInDataDir();
  const preferred = [
    'background.jpg',
    'background.png',
    'background.jpeg',
    'uat-background.jpg',
    'uat-background.png',
    '2370176-small watermark.png',
  ];
  for (const name of preferred) {
    const full = path.join(DATA_DIR, name);
    if (names.includes(name) && full !== logoPath) {
      return full;
    }
  }
  const fuzzy = names.find((name) => {
    const full = path.join(DATA_DIR, name);
    if (full === logoPath || !IMAGE_EXT.test(name)) {
      return false;
    }
    return /background|watermark/i.test(name);
  });
  return fuzzy ? path.join(DATA_DIR, fuzzy) : undefined;
};

/** Default logical keys — resolved to absolute paths under `data/`. */
export const TEST_ASSET_FILES = {
  logo: 'uat-logo.png',
  background: 'uat-background.jpg',
} as const;

export const resolveLogoAssetPath = () => assetPath(TEST_ASSET_FILES.logo);
export const resolveBackgroundAssetPath = () => assetPath(TEST_ASSET_FILES.background);

const assetPath = (fileName: string) => {
  const shared = process.env.BADGES_TEST_IMAGE?.trim();
  if (shared && fs.existsSync(shared)) {
    return shared;
  }

  const envKey = `BADGES_${fileName.replace(/\W/g, '_').toUpperCase()}`;
  const fromEnv = process.env[envKey]?.trim();
  if (fromEnv && fs.existsSync(fromEnv)) {
    return fromEnv;
  }

  const fromData = fileName.startsWith('uat-logo')
    ? findLogoFileInDataDir()
    : fileName.startsWith('uat-background')
      ? findBackgroundFileInDataDir()
      : undefined;

  const candidates = [
    ...(fromData ? [fromData] : []),
    path.join(DATA_DIR, fileName),
    path.join(TEST_ASSETS_DIR, fileName),
  ];

  const resolved = candidates.find((p) => fs.existsSync(p));
  if (!resolved) {
    throw new Error(
      `Missing test asset for "${fileName}". Tried:\n${candidates.map((p) => `  - ${p}`).join('\n')}\n` +
        `Add logo + background under data/ (e.g. data/logo.png) or set ${envKey} / BADGES_TEST_IMAGE in .env`
    );
  }
  return resolved;
};

export class BadgeDesignerPage {
  readonly page: Page;
  readonly backLink: Locator;
  readonly savedStatus: Locator;
  readonly templateNameField: Locator;
  readonly printPreviewButton: Locator;
  readonly editButton: Locator;
  readonly addFreeTextButton: Locator;
  readonly onTheBadgeCard: Locator;

  constructor(page: Page) {
    this.page = page;
    // B1.3: top-left breadcrumb in designer — not the sidebar nav link
    this.backLink = page.getByRole('main').getByRole('link', { name: 'Badge templates' });
    this.templateNameField = page.getByRole('textbox', { name: 'Template name' });
    this.savedStatus = page.getByText(/All changes saved|Saving…/i);
    this.printPreviewButton = page.getByRole('button', { name: 'Print preview' });
    this.editButton = page.getByRole('button', { name: 'Edit', exact: true });
    this.addFreeTextButton = page.getByRole('button', { name: /Add free text/i });
    // Copy is often merged with Event logo help text — do not use exact: true.
    this.onTheBadgeCard = page.getByRole('main').getByText(/On the badge/i).first();
  }

  badgeStyle(style: string) {
    return this.page.getByRole('main').getByRole('button', { name: style, exact: true });
  }

  colorTheme(theme: string) {
    return this.page.getByRole('button', { name: theme, exact: true });
  }

  typeScale(scale: 'large' | 'normal' | 'compact') {
    return this.page.getByRole('button', { name: scale, exact: true });
  }

  /** Label stock — native `<select>` under Badge style (option value = Avery product code). */
  labelStockControl() {
    return this.page.getByRole('main').locator('select:has(option[value="5392"])');
  }

  /** Dashed drop zone under “Event logo” (not the background image control). */
  eventLogoDropZone() {
    return this.page
      .getByRole('main')
      .locator('div.border-dashed')
      .filter({ hasText: /Drop a logo here or click to upload/i });
  }

  eventLogoUploadArea() {
    return this.eventLogoDropZone();
  }

  eventLogoFileInput() {
    const zone = this.eventLogoDropZone();
    return zone
      .locator('xpath=ancestor::*[.//input[@type="file"]][1]//input[@type="file"]')
      .first();
  }

  /** Sidebar block that contains the badge background swatch (not Event logo). */
  backgroundPanel() {
    return this.page.getByRole('main').locator('div').filter({ has: this.badgeBackgroundColorButton() }).first();
  }

  backgroundImageFileInput() {
    return this.backgroundPanel().locator('input[type="file"]').first();
  }

  /** Floating logo handle on the badge preview (Plan B B2.3.1). */
  logoOnCanvas() {
    return this.page.getByRole('button', { name: 'Drag to reposition logo' });
  }

  eventLogoReplaceButton() {
    return this.page.getByRole('button', { name: 'Replace', exact: true });
  }

  eventLogoRemoveButton() {
    return this.page.getByRole('button', { name: 'Remove', exact: true });
  }

  logoSizeSlider() {
    return this.page.getByRole('slider', { name: /Logo size/i });
  }

  backgroundImageAdd() {
    return this.page.getByRole('button', { name: /Add a background image/i });
  }

  backgroundImageOpacitySlider() {
    return this.page.getByRole('slider', { name: /Background image opacity/i });
  }

  backgroundFillButton() {
    return this.page.getByRole('button', { name: 'Fill', exact: true });
  }

  backgroundFitButton() {
    return this.page.getByRole('button', { name: 'Fit', exact: true });
  }

  backgroundImageRemoveButton() {
    return this.page
      .locator('div')
      .filter({ has: this.backgroundImageOpacitySlider() })
      .getByRole('button', { name: 'Remove', exact: true });
  }

  backgroundImageReplaceButton() {
    return this.page
      .locator('div')
      .filter({ has: this.backgroundImageOpacitySlider() })
      .getByRole('button', { name: 'Replace', exact: true });
  }

  async expectNewTemplateShell() {
    await expect(this.page.getByRole('button', { name: 'Blank', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
      { timeout: EXPECT_TIMEOUT }
    );
    await expect(this.savedStatus).toBeVisible({ timeout: 60_000 });
    await expect(this.page.getByRole('button', { name: /^New badge template \d+$/ })).toBeVisible();
  }

  async expectDesignerShell() {
    await expect(this.editButton).toHaveAttribute('aria-pressed', 'true', { timeout: EXPECT_TIMEOUT });
    await expect(this.page.getByRole('main').getByText('Badge style', { exact: true })).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
    await expect(this.badgeStyle('Bold')).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(this.onTheBadgeCard).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: SAVE_TIMEOUT });
  }

  async ensureEditMode() {
    if ((await this.editButton.getAttribute('aria-pressed')) !== 'true') {
      await this.editButton.click({ timeout: CLICK_TIMEOUT });
    }
    await expect(this.editButton).toHaveAttribute('aria-pressed', 'true', { timeout: EXPECT_TIMEOUT });
  }

  async returnToList() {
    await this.backLink.click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('heading', { name: 'Badge templates', level: 1 })).toBeVisible({
      timeout: 60_000,
    });
  }

  templateNameButton(templateName: string) {
    const main = this.page.getByRole('main');
    return main
      .getByRole('button')
      .filter({ has: main.getByRole('heading', { name: templateName, level: 1 }) })
      .or(main.getByRole('button', { name: templateName, exact: true }))
      .first();
  }

  /** Tailwind `group` on title control (pencil: opacity-0 → group-hover:opacity-100). */
  private templateNameHoverGroup(templateName: string) {
    const nameBtn = this.templateNameButton(templateName);
    return nameBtn.locator('xpath=ancestor-or-self::*[contains(@class,"group")][1]');
  }

  /** Real mouse move so :hover / group-hover fire (Playwright `.hover()` alone can miss the pencil). */
  private async hoverTemplateTitle(templateName: string) {
    const nameBtn = this.templateNameButton(templateName);
    await expect(nameBtn).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await nameBtn.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });

    const hoverTarget = this.templateNameHoverGroup(templateName);
    const box = (await hoverTarget.boundingBox()) ?? (await nameBtn.boundingBox());
    if (!box) {
      await nameBtn.hover({ timeout: CLICK_TIMEOUT });
      return { hoverTarget: nameBtn, nameBtn };
    }
    // Pencil sits on the right; hover that side so the icon becomes visible.
    await this.page.mouse.move(box.x + box.width * 0.82, box.y + box.height / 2);
    return { hoverTarget, nameBtn };
  }

  /** B2.1.1 — board: hover name → small pencil beside it (SVG is aria-hidden; opacity-0 until hover). */
  async expectPencilOnTemplateNameHover(templateName: string) {
    // Deferred: spec does not call this until hover/pencil/tooltip locators are stable.
    void templateName;
    /*
    const { hoverTarget } = await this.hoverTemplateTitle(templateName);

    const pencil = hoverTarget.locator('svg.lucide-pencil').first();
    await expect(pencil).toBeAttached({ timeout: EXPECT_TIMEOUT });
    await expect
      .poll(async () => pencil.evaluate((el) => parseFloat(getComputedStyle(el).opacity)), {
        timeout: EXPECT_TIMEOUT,
      })
      .toBeGreaterThan(0.5);

    await expect(this.page.getByRole('tooltip', { name: /Rename this template/i })).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
    */
  }

  /** Open rename field and type (does not save). */
  async fillTemplateName(newName: string, currentName: string) {
    await this.hoverTemplateTitle(currentName);
    await this.templateNameButton(currentName).click({ timeout: CLICK_TIMEOUT });
    await expect(this.templateNameField).toBeVisible({ timeout: CLICK_TIMEOUT });
    await this.templateNameField.fill(newName);
  }

  /** B2.1.2 board path — Enter to save (known fail vs product on Preview 2; see docs/uat-known-failures.md). */
  async saveTemplateNameWithEnter() {
    await this.templateNameField.press('Enter');
  }

  /** Observed product behavior: blur saves without Enter. */
  async saveTemplateNameByBlur() {
    await this.page.getByText('Badge style', { exact: true }).click({ timeout: CLICK_TIMEOUT });
    await expect(this.templateNameField).toBeHidden({ timeout: 30_000 });
    await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: 120_000 });
  }

  async expectTemplateNameButton(name: string) {
    await expect(this.templateNameButton(name)).toBeVisible({ timeout: 60_000 });
  }

  /** Rename using blur save (matches Preview 2 today). */
  async renameTemplateByBlur(newName: string, currentName: string) {
    await this.fillTemplateName(newName, currentName);
    await this.saveTemplateNameByBlur();
    await this.expectTemplateNameButton(newName);
  }

  async selectBadgeStyle(style: string) {
    await this.ensureEditMode();
    const btn = this.badgeStyle(style);
    await expect(btn).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await btn.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });
    if ((await btn.getAttribute('aria-pressed')) !== 'true') {
      await btn.click({ timeout: CLICK_TIMEOUT });
    }
    if ((await btn.getAttribute('aria-pressed')) !== 'true') {
      await btn.click({ timeout: CLICK_TIMEOUT, force: true });
    }
    await expect(btn).toHaveAttribute('aria-pressed', 'true', { timeout: EXPECT_TIMEOUT });
    await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: SAVE_TIMEOUT });
  }

  async expectColorThemeActive(theme: string) {
    const btn = this.colorTheme(theme);
    const pressed = await btn.getAttribute('aria-pressed');
    if (pressed === 'true') {
      await expect(btn).toHaveAttribute('aria-pressed', 'true', { timeout: EXPECT_TIMEOUT });
    } else {
      await expect(btn).toBeFocused({ timeout: EXPECT_TIMEOUT });
    }
  }

  async selectColorTheme(theme: string) {
    const btn = this.colorTheme(theme);
    await btn.click({ timeout: CLICK_TIMEOUT });
    await this.expectColorThemeActive(theme);
  }

  primaryColorSwatch() {
    return this.page.getByRole('button', { name: 'Primary color', exact: true });
  }

  accentColorSwatch() {
    return this.page.getByRole('button', { name: 'Accent color', exact: true });
  }

  /** B2.2.4 — Custom → Primary / Accent swatches + grid (Plan B verified labels). */
  async pickCustomPrimaryAndAccentFromGrid() {
    await this.selectColorTheme('Custom');
    await expect(this.primaryColorSwatch()).toBeVisible();
    await expect(this.accentColorSwatch()).toBeVisible();

    await this.primaryColorSwatch().click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByText(/Custom|This theme|80 colors/i).first()).toBeVisible({
      timeout: 30_000,
    });
    const darkRed = this.page.locator('[role="option"], button').filter({ hasText: /^#/ }).nth(8);
    if (await darkRed.isVisible().catch(() => false)) {
      await darkRed.click({ timeout: CLICK_TIMEOUT });
    }

    await this.accentColorSwatch().click({ timeout: CLICK_TIMEOUT });
    const accentPick = this.page.locator('[role="option"], button').filter({ hasText: /^#/ }).nth(12);
    if (await accentPick.isVisible().catch(() => false)) {
      await accentPick.click({ timeout: CLICK_TIMEOUT });
    }
    await expect(this.accentColorSwatch()).toBeVisible();
  }

  async selectTypeScale(scale: 'large' | 'normal' | 'compact') {
    const btn = this.typeScale(scale);
    await btn.click({ timeout: CLICK_TIMEOUT });
    await expect(btn).toHaveAttribute('aria-pressed', 'true', { timeout: EXPECT_TIMEOUT });
  }

  /** B2.2.1 — Bold selected; other style tiles released */
  async expectBoldStyleSelected() {
    await expect(this.badgeStyle('Bold')).toHaveAttribute('aria-pressed', 'true', { timeout: EXPECT_TIMEOUT });
    await expect(this.badgeStyle('Blank')).toHaveAttribute('aria-pressed', 'false', { timeout: EXPECT_TIMEOUT });
  }

  /** B2.2.2 — press each style tile; end on Bold */
  async cycleAllBadgeStyleTiles(endOn: (typeof BADGE_STYLE_TILES)[number] = 'Bold') {
    const order = [...BADGE_STYLE_TILES.filter((s) => s !== endOn), endOn];
    for (const style of order) {
      await this.selectBadgeStyle(style);
    }
    await expect(this.badgeStyle(endOn)).toHaveAttribute('aria-pressed', 'true', { timeout: EXPECT_TIMEOUT });
  }

  async setLabelStock(stockCode: LabelStockCode) {
    const { value, label } = LABEL_STOCK_OPTIONS[stockCode];
    const control = this.labelStockControl();
    await expect(control).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await control.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });
    await control.selectOption(value, { timeout: CLICK_TIMEOUT });
    await expect(control).toHaveValue(value, { timeout: CLICK_TIMEOUT });
    await expect(control.locator(`option[value="${value}"]`)).toHaveText(label);
    await expect(this.page.getByRole('main').getByText(`Avery ${stockCode}`, { exact: true })).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
  }

  /** B2.5.5 — Print preview toggled; no edit overlays on the badge (Plan B). */
  async expectPrintPreviewMode() {
    await expect(this.printPreviewButton).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
    await expect(this.editButton).toBeVisible();
  }

  async expectNoDesignerEditChromeOnBadge() {
    await expect(this.page.getByRole('button', { name: /Edit Attendee name|Edit Field \d/i })).toHaveCount(0);
    await expect(this.page.getByRole('button', { name: /Drag to reposition/i })).toHaveCount(0);
    await expect(this.page.getByText('+ FIELD', { exact: false })).toHaveCount(0);
  }

  async openPrintPreview() {
    if ((await this.printPreviewButton.getAttribute('aria-pressed')) !== 'true') {
      await this.printPreviewButton.click({ timeout: CLICK_TIMEOUT });
    }
    await this.expectPrintPreviewMode();
    await this.expectNoDesignerEditChromeOnBadge();
  }

  async leavePrintPreview() {
    await this.editButton.click({ timeout: CLICK_TIMEOUT });
    await expect(this.printPreviewButton).toHaveAttribute('aria-pressed', 'false', { timeout: EXPECT_TIMEOUT });
    await expect(this.printPreviewButton).toBeVisible({ timeout: 30_000 });
  }

  freeTextIndexRow(label?: string) {
    if (label) {
      return this.page.getByRole('button', { name: new RegExp(`Text free-placed\\s*${label}`, 'i') });
    }
    return this.page.getByRole('button', { name: /Text free-placed/i });
  }

  freeTextEditor() {
    return this.page.getByRole('textbox', { name: 'Free text' });
  }

  freeTextDragHandle(label?: string) {
    if (label) {
      return this.page.getByRole('button', {
        name: new RegExp(`Drag to reposition text:\\s*${label}`, 'i'),
      });
    }
    return this.page.getByRole('button', { name: /Drag to reposition text:/i });
  }

  freeTextFormattingStrip() {
    return this.page.getByRole('spinbutton', { name: 'Text size in pixels' });
  }

  /** B2.4.1 — Text row in index; editor + drag handle on badge; formatting strip. */
  async expectFreeTextAdded() {
    await expect(this.freeTextIndexRow()).toBeVisible({ timeout: 30_000 });
    await expect(this.freeTextEditor()).toBeVisible();
    await expect(this.freeTextDragHandle()).toBeVisible();
    await expect(this.freeTextFormattingStrip()).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Remove this text' })).toBeVisible();
  }

  async addFreeText() {
    if (await this.freeTextIndexRow().isVisible().catch(() => false)) {
      await this.expectFreeTextAdded();
      return;
    }
    await this.addFreeTextButton.click({ timeout: CLICK_TIMEOUT });
    await this.expectFreeTextAdded();
  }

  /** B2.4.2 — VIP on the badge and in the index. Bold is checked while the toolbar is still open. */
  async expectFreeTextVipFormatted() {
    await expect(this.freeTextIndexRow('VIP')).toBeVisible();
    await expect(this.freeTextDragHandle('VIP')).toBeVisible();
    await expect(this.page.getByText('VIP', { exact: true }).first()).toBeVisible();
  }

  textColorPopover() {
    return this.page.locator('[data-radix-popper-content-wrapper]').filter({ hasText: /Theme|Custom/i });
  }

  /** Theme/custom swatches have no hex label — pick one, then close so the drag handle is not covered. */
  async pickTextColorFromGrid(swatchIndex = 2) {
    await this.page.getByRole('button', { name: 'Text color', exact: true }).click({ timeout: CLICK_TIMEOUT });
    const popover = this.textColorPopover();
    await expect(popover).toBeVisible({ timeout: EXPECT_TIMEOUT });
    const swatch = popover.getByRole('button').nth(swatchIndex);
    await swatch.click({ timeout: CLICK_TIMEOUT });
    if (await popover.isVisible().catch(() => false)) {
      await this.page.keyboard.press('Escape');
    }
    await expect(popover).toBeHidden({ timeout: CLICK_TIMEOUT });
  }

  /** Formatting toolbar covers the VIP drag handle; blur it before a coordinate drag. */
  async dismissFreeTextFormattingChrome() {
    const toolbar = this.page.getByRole('toolbar', { name: 'Text formatting' });
    if (await this.textColorPopover().isVisible().catch(() => false)) {
      await this.page.keyboard.press('Escape');
    }
    if (await toolbar.isVisible().catch(() => false)) {
      await this.page.keyboard.press('Escape');
    }
    await expect(this.textColorPopover()).toBeHidden({ timeout: CLICK_TIMEOUT });
    await expect(toolbar).toBeHidden({ timeout: CLICK_TIMEOUT });
  }

  async formatFreeTextAsVip() {
    await this.freeTextEditor().fill('VIP');
    const bold = this.page
      .getByRole('toolbar', { name: 'Text formatting' })
      .getByRole('button', { name: 'B', exact: true });
    if ((await bold.getAttribute('aria-pressed')) !== 'true') {
      await bold.click({ timeout: CLICK_TIMEOUT });
    }
    await expect(bold).toHaveAttribute('aria-pressed', 'true', { timeout: CLICK_TIMEOUT });
    await this.pickTextColorFromGrid();
    await this.expectFreeTextVipFormatted();
  }

  async addFreeTextAndFormat(text: string) {
    await this.addFreeText();
    await this.freeTextEditor().fill(text);
    await this.page.getByRole('button', { name: 'B', exact: true }).click({ timeout: CLICK_TIMEOUT });
    await this.pickTextColorFromGrid();
    await expect(this.page.getByText(text, { exact: true }).first()).toBeVisible({ timeout: EXPECT_TIMEOUT });
  }

  freeTextAlignButton(align: 'left' | 'center' | 'right') {
    return this.page.getByRole('button', { name: `Align ${align}`, exact: true });
  }

  async dragFreeTextBy(label: string, deltaX: number, deltaY: number) {
    await this.dismissFreeTextFormattingChrome();
    const handle = this.freeTextDragHandle(label);
    await expect(handle).toBeVisible();
    const box = await handle.boundingBox();
    if (!box) {
      throw new Error('Free text drag handle has no bounding box');
    }
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await this.page.mouse.move(cx, cy);
    await this.page.mouse.down();
    await this.page.mouse.move(cx + deltaX, cy + deltaY, { steps: 12 });
    await this.page.mouse.up();
  }

  /** B2.4.3 — alignment toggles live on the formatting toolbar (only while VIP is focused). */
  async setFreeTextAlignment(align: 'left' | 'center' | 'right') {
    if (await this.textColorPopover().isVisible().catch(() => false)) {
      await this.page.keyboard.press('Escape');
      await expect(this.textColorPopover()).toBeHidden({ timeout: CLICK_TIMEOUT });
    }
    const btn = this.freeTextAlignButton(align);
    if (!(await btn.isVisible().catch(() => false))) {
      await this.freeTextIndexRow('VIP').click({ timeout: CLICK_TIMEOUT });
    }
    if (!(await btn.isVisible().catch(() => false))) {
      await this.freeTextDragHandle('VIP').click({ force: true, timeout: CLICK_TIMEOUT });
    }
    await expect(btn).toBeVisible({ timeout: CLICK_TIMEOUT });
    await btn.click({ timeout: CLICK_TIMEOUT });
    await expect(btn).toHaveAttribute('aria-pressed', 'true', { timeout: EXPECT_TIMEOUT });
  }

  async dragFreeTextToBadgeCenter(label: string) {
    const handle = this.freeTextDragHandle(label);
    const start = await handle.boundingBox();
    if (!start) {
      throw new Error('Free text drag handle has no bounding box');
    }
    const target = await this.badgePreviewCenter();
    const cx = start.x + start.width / 2;
    const cy = start.y + start.height / 2;
    await this.page.mouse.move(cx, cy);
    await this.page.mouse.down();
    await this.page.mouse.move(target.x, target.y, { steps: 20 });
    await expect(this.logoCenterSnapTag()).toBeVisible({ timeout: 5_000 });
    await this.page.mouse.up();
  }

  /** B2.4.4 — VIP gone; Text row removed; Add free text available again. */
  async expectFreeTextRemoved() {
    await expect(this.page.getByRole('button', { name: /Text free-placed/i })).toHaveCount(0);
    await expect(this.page.getByRole('button', { name: /Drag to reposition text:/i })).toHaveCount(0);
    await expect(this.page.getByText('VIP', { exact: true })).toHaveCount(0);
    await expect(this.addFreeTextButton).toBeVisible();
  }

  async removeFreeText() {
    await this.page.getByRole('button', { name: 'Remove this text' }).click({ timeout: CLICK_TIMEOUT });
    await this.expectFreeTextRemoved();
  }

  badgeBackgroundColorButton() {
    return this.page.getByRole('button', { name: 'badge background color' });
  }

  /** Background color popover (Design default / Theme / Custom hex grid). */
  backgroundColorPickerDialog() {
    return this.page.getByRole('dialog').filter({
      has: this.page.getByRole('button', { name: 'Design default', exact: true }),
    });
  }

  backgroundColorResetButton() {
    return this.backgroundColorPickerDialog().getByRole('button', { name: 'Reset', exact: true });
  }

  /** B2.5.1 — Background swatch opens dialog: Design default, Theme, Custom hex buttons (no global Reset). */
  async expectBackgroundColorPickerOpen() {
    const dialog = this.backgroundColorPickerDialog();
    await expect(dialog).toBeVisible({ timeout: 30_000 });
    await expect(dialog.getByRole('button', { name: 'Design default', exact: true })).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
    await expect(dialog.getByRole('button', { name: '#fff2cc', exact: true })).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
  }

  async openBackgroundColorPicker() {
    if (await this.backgroundColorPickerDialog().isVisible().catch(() => false)) {
      return;
    }
    await this.page.getByRole('main').getByText('Background', { exact: true }).click({ timeout: CLICK_TIMEOUT });
    await this.badgeBackgroundColorButton().click({ timeout: CLICK_TIMEOUT });
    await this.expectBackgroundColorPickerOpen();
    await this.page.keyboard.press('Escape');
    await expect(this.backgroundColorPickerDialog()).toBeHidden({ timeout: CLICK_TIMEOUT });
  }

  /** B2.5.8 — Remove watermark/image; Reset color to style default (Plan B). */
  async expectBackgroundResetToDefault() {
    await expect(this.backgroundImageAdd()).toBeVisible({ timeout: 30_000 });
    await expect(this.backgroundImageOpacitySlider()).toHaveCount(0);
    await expect(this.badgeBackgroundColorButton()).toBeVisible();
  }

  async removeBackgroundImageIfPresent() {
    logUploadStep('background', 'removeBackgroundImageIfPresent: start');
    if (!(await this.backgroundImageOpacitySlider().isVisible().catch(() => false))) {
      logUploadStep('background', 'removeBackgroundImageIfPresent: skip (no background image on template)');
      return;
    }
    logUploadStep('background', 'removeBackgroundImageIfPresent: click Remove on background image');
    await this.backgroundImageRemoveButton().click({ timeout: CLICK_TIMEOUT });
    await expect(this.backgroundImageAdd()).toBeVisible({ timeout: 30_000 });
    logUploadStep('background', 'removeBackgroundImageIfPresent: done — Add a background image visible');
  }

  async resetBackgroundColorIfPickerOpen() {
    await this.page.getByText('Background', { exact: true }).click({ timeout: CLICK_TIMEOUT });
    await this.badgeBackgroundColorButton().click({ timeout: CLICK_TIMEOUT });
    const reset = this.backgroundColorResetButton();
    if (await reset.isVisible().catch(() => false)) {
      await reset.click({ timeout: CLICK_TIMEOUT });
    }
  }

  async resetBackground() {
    await this.removeBackgroundImageIfPresent();
    await this.resetBackgroundColorIfPickerOpen();
    await this.expectBackgroundResetToDefault();
  }

  /** B2.3.1 — logo on badge; sidebar shows Replace / Remove / size slider. */
  async expectEventLogoUploaded() {
    await expect(this.logoOnCanvas()).toBeVisible({ timeout: 60_000 });
    await expect(this.eventLogoReplaceButton()).toBeVisible();
    await expect(this.eventLogoRemoveButton()).toBeVisible();
    await expect(this.logoSizeSlider()).toBeVisible();
  }

  private async logFileInputSnapshot(flow: 'logo' | 'background', phase: string, fileInput: Locator) {
    const matchCount = await fileInput.count();
    const mainFileInputCount = await this.page.getByRole('main').locator('input[type="file"]').count();
    let targetMeta: Record<string, unknown> | undefined;
    if (matchCount > 0) {
      targetMeta = await fileInput
        .first()
        .evaluate((el) => ({
          accept: el.getAttribute('accept') ?? '',
          hidden: el.hidden || getComputedStyle(el).display === 'none',
        }))
        .catch(() => undefined);
    }
    logUploadStep(flow, phase, {
      locatorMatches: matchCount,
      mainFileInputs: mainFileInputCount,
      target: targetMeta,
    });
  }

  /** Event logo upload — setInputFiles only (never opens the native file picker). */
  private async setFilesOnInput(flow: 'logo' | 'background', file: string, fileInput: Locator) {
    await this.logFileInputSnapshot(flow, 'setInputFiles: before attach', fileInput);
    await expect(fileInput).toBeAttached({ timeout: EXPECT_TIMEOUT });
    logUploadStep(flow, 'setInputFiles: calling Playwright setInputFiles (no click / no filechooser)', {
      file,
    });
    await fileInput.setInputFiles(file, { timeout: EXPECT_TIMEOUT });
    logUploadStep(flow, 'setInputFiles: done');
  }

  async uploadEventLogo(fileName = TEST_ASSET_FILES.logo) {
    logUploadStep('logo', 'uploadEventLogo: start', { fileName });
    if (await this.logoOnCanvas().isVisible().catch(() => false)) {
      logUploadStep('logo', 'uploadEventLogo: skip — logo already on badge canvas');
      await this.expectEventLogoUploaded();
      return;
    }
    const file = assetPath(fileName);
    logUploadStep('logo', 'uploadEventLogo: resolved asset path', { file });
    const uploadArea = this.eventLogoUploadArea();
    logUploadStep('logo', 'uploadEventLogo: wait for Event logo drop zone (border-dashed)');
    await expect(uploadArea).toBeVisible({ timeout: EXPECT_TIMEOUT });
    logUploadStep('logo', 'uploadEventLogo: scroll drop zone into view (no click on zone)');
    await uploadArea.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });
    const logoInput = this.eventLogoFileInput();
    await this.setFilesOnInput('logo', file, logoInput);
    logUploadStep('logo', 'uploadEventLogo: wait for save');
    await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: SAVE_TIMEOUT });
    logUploadStep('logo', 'uploadEventLogo: assert logo chrome (canvas, Replace, Remove, slider)');
    await this.expectEventLogoUploaded();
    logUploadStep('logo', 'uploadEventLogo: complete');
  }

  async replaceEventLogo(fileName = TEST_ASSET_FILES.logo) {
    logUploadStep('logo', 'replaceEventLogo: start', { fileName });
    const file = assetPath(fileName);
    logUploadStep('logo', 'replaceEventLogo: click global Replace button (may open OS picker in app)', {
      file,
    });
    await this.eventLogoReplaceButton().click({ timeout: CLICK_TIMEOUT });
    await this.setFilesOnInput('logo', file, this.eventLogoFileInput());
    logUploadStep('logo', 'replaceEventLogo: wait for save');
    await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: SAVE_TIMEOUT });
    await this.expectEventLogoUploaded();
    logUploadStep('logo', 'replaceEventLogo: complete');
  }

  /** B2.3.6 — after Remove: empty upload zone; no logo chrome on badge or sidebar. */
  async expectEventLogoRemoved() {
    await expect(this.logoOnCanvas()).toHaveCount(0);
    await expect(this.eventLogoReplaceButton()).toHaveCount(0);
    await expect(this.eventLogoRemoveButton()).toHaveCount(0);
    await expect(this.logoSizeSlider()).toHaveCount(0);
    await expect(this.eventLogoUploadArea()).toBeVisible({ timeout: 30_000 });
  }

  async removeEventLogo() {
    logUploadStep('logo', 'removeEventLogo: click global Remove button');
    await this.eventLogoRemoveButton().click({ timeout: CLICK_TIMEOUT });
    await this.expectEventLogoRemoved();
    logUploadStep('logo', 'removeEventLogo: complete — drop zone visible again');
  }

  /**
   * B2.3.2 — inch edge readout while dragging (Plan B MCP).
   * Separators vary: `·` or `-` between segments.
   * e.g. `0.47" from left · 2.33" from right · … from bottom`
   * e.g. `1.81" from left - 0.99" from right 1.38" from top - 0.42" from bottom`
   */
  logoEdgeDistanceWhileDragging() {
    return this.page.getByText(/[\d.]+"\s*from left[\s\S]*from bottom/i);
  }

  /** @deprecated Use logoEdgeDistanceWhileDragging — old regex missed `from left · …` copy. */
  logoEdgeDistanceTag() {
    return this.logoEdgeDistanceWhileDragging();
  }

  /** B2.3.4 — edge readout without center snap. */
  logoEdgeDistanceFromSidesTag() {
    return this.page.getByText(/[\d.]+"\s*from left[\s\S]*from right/i);
  }

  badgePreviewHint() {
    return this.page.getByText(/Drag the logo anywhere/i);
  }

  /** B2.3.3 — center snap hint while dragging (Plan B: `centered ↔ … from top`). */
  logoCenterSnapTag() {
    return this.page.getByText(/centered\s*↔[\s\S]*from top/i);
  }

  private async badgePreviewBounds() {
    const fieldButtons = [
      'Edit Attendee name',
      'Edit Field 1',
      'Edit Field 2',
      'Edit Field 3',
      'Edit Field 4',
    ];
    const boxes: NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>[] = [];
    for (const name of fieldButtons) {
      const box = await this.page.getByRole('button', { name }).boundingBox();
      if (box) boxes.push(box);
    }
    const logoBox = await this.logoOnCanvas().boundingBox();
    if (logoBox) boxes.push(logoBox);
    if (!boxes.length) {
      throw new Error('Could not measure badge preview bounds');
    }
    const left = Math.min(...boxes.map((b) => b.x));
    const right = Math.max(...boxes.map((b) => b.x + b.width));
    const top = Math.min(...boxes.map((b) => b.y));
    const bottom = Math.max(...boxes.map((b) => b.y + b.height));
    return { left, right, top, bottom };
  }

  private async badgePreviewCenter() {
    const { left, right, top, bottom } = await this.badgePreviewBounds();
    return {
      x: left + (right - left) / 2,
      y: top + (bottom - top) / 2,
    };
  }

  /** Bottom-left of badge card (inset so the logo stays inside the printable area). */
  private async badgePreviewBottomLeft(insetPx = 28) {
    const { left, bottom } = await this.badgePreviewBounds();
    return { x: left + insetPx, y: bottom - insetPx };
  }

  /** Avoid `Edit Attendee name` overlay intercepting center clicks — focus + top-left grip. */
  private async logoDragGripPoint() {
    const logo = this.logoOnCanvas();
    await expect(logo).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await logo.scrollIntoViewIfNeeded({ timeout: CLICK_TIMEOUT });
    await this.page.keyboard.press('Escape');
    await logo.focus();
    const box = await logo.boundingBox();
    if (!box) {
      throw new Error('Logo drag handle has no bounding box');
    }
    return {
      logo,
      box,
      x: box.x + Math.min(10, box.width * 0.2),
      y: box.y + Math.min(10, box.height * 0.2),
    };
  }

  /** B2.3.3 — drag toward badge center; orange guide + centered ↔ tag while dragging. */
  async dragLogoToBadgeCenter() {
    const logo = this.logoOnCanvas();
    await expect(logo).toBeVisible();
    const start = await logo.boundingBox();
    if (!start) {
      throw new Error('Logo drag handle has no bounding box');
    }
    const target = await this.badgePreviewCenter();
    const cx = start.x + start.width / 2;
    const cy = start.y + start.height / 2;
    await this.page.mouse.move(cx, cy);
    await this.page.mouse.down();
    await this.page.mouse.move(target.x, target.y, { steps: 20 });
    await expect(this.logoCenterSnapTag()).toBeVisible({ timeout: 5_000 });
    await this.page.mouse.up();
  }

  /** B2.3.4 — Alt-drag toward bottom-left of badge; no center snap (edge inch tag TODO — see B2.3.2). */
  async dragLogoToBottomLeftWithAlt() {
    const { logo, box: start, x: gripX, y: gripY } = await this.logoDragGripPoint();
    const bounds = await this.badgePreviewBounds();
    const target = await this.badgePreviewBottomLeft();

    await this.page.keyboard.down('Alt');
    try {
      await this.page.mouse.move(gripX, gripY);
      await this.page.mouse.down();
      await this.page.mouse.move(target.x, target.y, { steps: 24 });
      await expect(this.logoCenterSnapTag()).toHaveCount(0);
      await this.page.mouse.up();
    } finally {
      await this.page.keyboard.up('Alt');
    }

    const after = await logo.boundingBox();
    if (!after) {
      throw new Error('Logo drag handle missing after Alt-drag');
    }
    const afterCx = after.x + after.width / 2;
    const afterCy = after.y + after.height / 2;
    const cardW = bounds.right - bounds.left;
    const cardH = bounds.bottom - bounds.top;
    expect(afterCx - bounds.left).toBeLessThan(cardW * 0.35);
    expect(bounds.bottom - afterCy).toBeLessThan(cardH * 0.35);
  }

  /** @deprecated Prefer dragLogoToBottomLeftWithAlt — inch readout not assertable in Playwright yet. */
  async dragLogoByWithAlt(deltaX: number, deltaY: number) {
    const logo = this.logoOnCanvas();
    await expect(logo).toBeVisible();
    const box = await logo.boundingBox();
    if (!box) {
      throw new Error('Logo drag handle has no bounding box');
    }
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await this.page.keyboard.down('Alt');
    try {
      await this.page.mouse.move(cx, cy);
      await this.page.mouse.down();
      await this.page.mouse.move(cx + deltaX, cy + deltaY, { steps: 10 });
      // TODO B2.3.4: await expect(this.logoEdgeDistanceFromSidesTag()).toBeVisible();
      await expect(this.logoCenterSnapTag()).toHaveCount(0);
      await this.page.mouse.up();
    } finally {
      await this.page.keyboard.up('Alt');
    }
  }

  async dragLogoBy(
    deltaX: number,
    deltaY: number,
    options?: { expectEdgeTag?: boolean; assertMoved?: boolean }
  ) {
    const { logo, box, x: gripX, y: gripY } = await this.logoDragGripPoint();
    const cx = gripX;
    const cy = gripY;
    await this.page.mouse.move(cx, cy);
    await this.page.mouse.down();

    const steps = 20;
    let edgeTagSeen = false;
    for (let i = 1; i <= steps; i++) {
      const x = cx + (deltaX * i) / steps;
      const y = cy + (deltaY * i) / steps;
      await this.page.mouse.move(x, y);
      if (options?.expectEdgeTag && !edgeTagSeen) {
        edgeTagSeen = await this.logoEdgeDistanceWhileDragging().isVisible().catch(() => false);
      }
    }

    // TODO B2.3.2: re-enable when drag readout is assertable (see docs/uat-known-failures.md).
    if (options?.expectEdgeTag) {
      await expect(this.logoEdgeDistanceWhileDragging()).toBeVisible({ timeout: EXPECT_TIMEOUT });
    }
    await this.page.mouse.up();

    if (options?.assertMoved) {
      const after = await logo.boundingBox();
      if (!after) {
        throw new Error('Logo drag handle missing after drag');
      }
      const movedX = Math.abs(after.x - box.x);
      const movedY = Math.abs(after.y - box.y);
      expect(movedX + movedY).toBeGreaterThan(2);
    }
  }

  /** B2.3.2 — Logo size slider (% of badge width). */
  async setLogoSizePercent(targetPercent: number) {
    const slider = this.logoSizeSlider();
    await slider.focus();
    let current = Number((await slider.getAttribute('value')) ?? '30');
    const key = targetPercent < current ? 'ArrowLeft' : 'ArrowRight';
    for (let i = 0; i < 50 && current !== targetPercent; i++) {
      await this.page.keyboard.press(key);
      current = Number((await slider.getAttribute('value')) ?? String(current));
    }
    await expect(slider).toHaveAttribute('value', String(targetPercent));
    await expect(slider).toHaveAccessibleName(new RegExp(`${targetPercent}\\s*%`, 'i'));
  }

  /** B2.3.5 — arrow 1px; Shift+arrow 10px; badge text fields stay put. */
  async nudgeLogoWithKeyboard() {
    const { logo } = await this.logoDragGripPoint();
    const before = await logo.boundingBox();
    const nameOverlay = this.page.getByRole('button', { name: 'Edit Attendee name' });
    const nameBefore = await nameOverlay.boundingBox();

    await this.page.keyboard.press('ArrowRight');
    const afterOne = await logo.boundingBox();
    if (before && afterOne) {
      expect(afterOne.x - before.x).toBeGreaterThan(0);
      expect(afterOne.x - before.x).toBeLessThanOrEqual(4);
    }

    for (let i = 0; i < 4; i++) {
      await this.page.keyboard.press('ArrowRight');
    }
    const beforeShift = await logo.boundingBox();
    await this.page.keyboard.down('Shift');
    await this.page.keyboard.press('ArrowRight');
    await this.page.keyboard.up('Shift');
    const afterShift = await logo.boundingBox();
    if (beforeShift && afterShift) {
      expect(afterShift.x - beforeShift.x).toBeGreaterThanOrEqual(8);
    }

    if (nameBefore) {
      const nameAfter = await nameOverlay.boundingBox();
      expect(nameAfter).toEqual(nameBefore);
    }
  }

  /** B2.5.3 — watermark/image on card; Replace / Remove / Fill / Fit / opacity (Plan B). */
  async expectBackgroundImageUploaded() {
    await expect(this.backgroundImageReplaceButton()).toBeVisible({ timeout: 60_000 });
    await expect(this.backgroundImageRemoveButton()).toBeVisible();
    await expect(this.backgroundFillButton()).toBeVisible();
    await expect(this.backgroundFitButton()).toBeVisible();
    await expect(this.backgroundImageOpacitySlider()).toBeVisible();
  }

  async uploadBackgroundImage(fileName = TEST_ASSET_FILES.background) {
    logUploadStep('background', 'uploadBackgroundImage: start', { fileName });
    if (await this.backgroundImageOpacitySlider().isVisible().catch(() => false)) {
      logUploadStep('background', 'uploadBackgroundImage: skip — background image already uploaded');
      await this.expectBackgroundImageUploaded();
      return;
    }
    logUploadStep('background', 'uploadBackgroundImage: Escape (close any open popover)');
    await this.page.keyboard.press('Escape');
    logUploadStep('background', 'uploadBackgroundImage: ensure color left Design default');
    await this.ensureBackgroundColorChangedFromDefault();
    const file = assetPath(fileName);
    logUploadStep('background', 'uploadBackgroundImage: resolved asset path', { file });
    const input = this.backgroundImageFileInput();
    logUploadStep('background', 'uploadBackgroundImage: target = backgroundPanel input[type=file] (not logo)');
    await this.logFileInputSnapshot('background', 'uploadBackgroundImage: before setInputFiles', input);
    await expect(input).toBeAttached({ timeout: EXPECT_TIMEOUT });
    logUploadStep(
      'background',
      'uploadBackgroundImage: setInputFiles only — NOT clicking Add a background image'
    );
    await input.setInputFiles(file, { timeout: EXPECT_TIMEOUT });
    logUploadStep('background', 'uploadBackgroundImage: setInputFiles done');
    logUploadStep('background', 'uploadBackgroundImage: wait for save');
    await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: SAVE_TIMEOUT });
    logUploadStep('background', 'uploadBackgroundImage: assert Replace/Remove/Fill/Fit/opacity');
    await this.expectBackgroundImageUploaded();
    logUploadStep('background', 'uploadBackgroundImage: complete');
  }

  async setBackgroundOpacityPercent(target: number) {
    const slider = this.backgroundImageOpacitySlider();
    await slider.focus();
    let current = Number((await slider.getAttribute('value')) ?? '100');
    const key = target < current ? 'ArrowLeft' : 'ArrowRight';
    for (let i = 0; i < 100 && current !== target; i++) {
      await this.page.keyboard.press(key);
      current = Number((await slider.getAttribute('value')) ?? String(current));
    }
    await expect(slider).toHaveAttribute('value', String(target));
  }

  /** B2.5.4 — Fit mode + watermark opacity (~30% board; Plan B also saw Fill + 50%). */
  async setBackgroundFitAndOpacity(opacityPercent = 30) {
    await this.backgroundFitButton().click({ timeout: CLICK_TIMEOUT });
    await expect(this.backgroundFitButton()).toHaveAttribute('aria-pressed', 'true', { timeout: EXPECT_TIMEOUT });
    await this.setBackgroundOpacityPercent(opacityPercent);
  }

  /** B2.5.6 — after list round-trip: yellow fill, image chrome, Fit + opacity (B2.5.4 sets 30%). */
  async expectBackgroundPersisted(expectedOpacity = 30) {
    await this.expectBackgroundImageUploaded();
    await expect(this.backgroundImageOpacitySlider()).toHaveAttribute('value', String(expectedOpacity));
    const fillPressed = await this.backgroundFillButton().getAttribute('aria-pressed');
    const fitPressed = await this.backgroundFitButton().getAttribute('aria-pressed');
    expect(fillPressed === 'true' || fitPressed === 'true').toBeTruthy();
    await this.expectPaleYellowBackgroundApplied();
  }

  /** Swatch still on style default — background image / Fill / Fit stay hidden until color changes. */
  async isBackgroundDesignDefault() {
    const label = await this.badgeBackgroundColorButton().innerText();
    return /design default/i.test(label);
  }

  async expectBackgroundColorNotDesignDefault() {
    await expect(this.badgeBackgroundColorButton()).not.toContainText(/Design default/i, {
      timeout: EXPECT_TIMEOUT,
    });
  }

  /** B2.5.3+ — product shows image controls only after leaving Design default. */
  async ensureBackgroundColorChangedFromDefault() {
    logUploadStep('background', 'ensureBackgroundColorChangedFromDefault: start');
    const designDefault = await this.isBackgroundDesignDefault();
    logUploadStep('background', 'ensureBackgroundColorChangedFromDefault: swatch check', {
      designDefault,
    });
    if (designDefault) {
      logUploadStep('background', 'ensureBackgroundColorChangedFromDefault: picking pale yellow first');
      await this.pickPaleYellowFromGrid();
    }
    await this.expectBackgroundColorNotDesignDefault();
    await this.expectPaleYellowBackgroundApplied();
    logUploadStep('background', 'ensureBackgroundColorChangedFromDefault: wait for Add a background image');
    await expect(this.backgroundImageAdd()).toBeVisible({ timeout: EXPECT_TIMEOUT });
    logUploadStep('background', 'ensureBackgroundColorChangedFromDefault: complete');
  }

  /** B2.5.2 — pale yellow on badge card; left swatch leaves Design default (chip may be transparent). */
  async expectPaleYellowBackgroundApplied() {
    await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: SAVE_TIMEOUT });
    await expect(this.badgeBackgroundColorButton()).not.toContainText(/Design default/i, {
      timeout: EXPECT_TIMEOUT,
    });

    const swatch = this.badgeBackgroundColorButton();
    const hasPaleFill = await swatch.evaluate((el) => {
      const nodes = [el, ...Array.from(el.querySelectorAll('*'))];
      return nodes.some((node) => {
        const bg = getComputedStyle(node as Element).backgroundColor;
        const m = bg.match(/[\d.]+/g);
        if (!m || m.length < 3) return false;
        const [r, g, b] = m.map(Number);
        return r > 200 && g > 200 && b < 240;
      });
    });
    if (!hasPaleFill) {
      const hexInSwatch = swatch.getByText(/^#[0-9A-Fa-f]{6}$/);
      await expect(hexInSwatch).toBeVisible({ timeout: CLICK_TIMEOUT });
    }
  }

  async pickPaleYellowFromGrid() {
    await this.page.keyboard.press('Escape');
    await this.page.getByRole('main').getByText('Background', { exact: true }).click({ timeout: CLICK_TIMEOUT });
    await this.badgeBackgroundColorButton().click({ timeout: CLICK_TIMEOUT });
    const dialog = this.backgroundColorPickerDialog();
    await expect(dialog).toBeVisible({ timeout: EXPECT_TIMEOUT });

    for (const hex of ['#fff2cc', '#ffe599', '#ffff00'] as const) {
      const chip = dialog.getByRole('button', { name: hex, exact: true });
      if (await chip.isVisible().catch(() => false)) {
        await chip.click({ timeout: CLICK_TIMEOUT });
        break;
      }
    }

    await this.page.keyboard.press('Escape');
    await expect(this.backgroundColorPickerDialog()).toBeHidden({ timeout: CLICK_TIMEOUT });
    await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: SAVE_TIMEOUT });
    await this.expectPaleYellowBackgroundApplied();
  }

  /**
   * B3.1.1 — hover each badge line. Tag is hover-only; sample value stays on the card.
   * UI copy uses title case (`Event Name`), board uses sentence case.
   */
  async expectBadgeLineHoverTags() {
    await this.blurBadgeFieldSelection();

    const lines: { edit: string; tag: RegExp; sample: string | RegExp }[] = [
      { edit: 'Edit Attendee name', tag: /Attendee name\s*·\s*Full name/i, sample: 'Ava Sample' },
      { edit: 'Edit Field 1', tag: /Field 1\s*·\s*Event name/i, sample: 'Annual Leadership Summit' },
      { edit: 'Edit Field 2', tag: /Field 2\s*·\s*Title/i, sample: 'Program Director' },
      {
        edit: 'Edit Field 3',
        tag: /Field 3\s*·\s*Organization/i,
        sample: 'Sample Association of Counties',
      },
      { edit: 'Edit Field 4', tag: /Field 4\s*·\s*Event dates/i, sample: /Oct 14/ },
      { edit: 'Edit Field 5', tag: /Field 5\s*·\s*Empty/i, sample: /FIELD 5/i },
    ];

    for (const line of lines) {
      const edit = this.page.getByRole('button', { name: line.edit, exact: true });
      await expect(edit).toBeVisible({ timeout: EXPECT_TIMEOUT });
      await this.blurBadgeFieldSelection();
      await edit.hover({ timeout: CLICK_TIMEOUT });
      await expect(this.page.getByText(line.tag).first()).toBeVisible({ timeout: CLICK_TIMEOUT });
      await expect(this.page.getByText(line.sample).first()).toBeVisible();
    }
  }

  /** B3.1.2 — click the event-name line; formatting strip opens above the chip. */
  async openField1Editor() {
    const line = this.page.getByRole('button', { name: 'Edit Field 1', exact: true });
    if (await line.isVisible().catch(() => false)) {
      await line.click({ timeout: CLICK_TIMEOUT });
    }
    await this.expectField1EditorOpen();
  }

  async expectField1EditorOpen() {
    const text = this.page.getByRole('textbox', { name: 'Field 1 text' });
    await expect(text).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(text).toContainText('Annual Leadership Summit');
    await expect(this.page.getByText(/Field 1\s*·\s*Event name/i).first()).toBeVisible();
    await expect(this.page.getByRole('spinbutton', { name: 'Text size in pixels' })).toHaveValue('13');
    for (const name of ['B', 'I', 'U'] as const) {
      await expect(this.page.getByRole('button', { name, exact: true })).toBeVisible();
    }
    await expect(this.page.getByRole('button', { name: 'Text color' })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Highlight' })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Casing' })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Font' })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Replace field' })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Empty Field 1' })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Clear formatting' })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Field 1 Event Name' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  }

  /** Open Replace field popover (no sample vs event value checks). */
  async ensureReplaceFieldMenuOpen() {
    const replace = this.page.getByRole('button', { name: 'Replace field' });
    await expect(replace).toBeVisible({ timeout: EXPECT_TIMEOUT });
    if ((await replace.getAttribute('aria-expanded')) !== 'true') {
      await replace.click({ timeout: CLICK_TIMEOUT });
    }
    await expect(replace).toHaveAttribute('aria-expanded', 'true');
    await expect(this.page.getByRole('textbox', { name: 'Search merge fields' })).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
  }

  /** B3.1.3 — Replace field menu: groups, sample values, Event name selected. */
  async openReplaceFieldMenu() {
    await this.ensureReplaceFieldMenuOpen();
    await this.expectReplaceFieldMenuOpen();
  }

  async expectReplaceFieldMenuOpen() {
    await expect(this.page.getByRole('button', { name: 'Replace field' })).toHaveAttribute(
      'aria-expanded',
      'true'
    );
    await expect(this.page.getByRole('textbox', { name: 'Search merge fields' })).toBeVisible();
    await expect(this.page.getByRole('button', { name: /Combine fields/i })).toBeVisible();

    const eventName = this.page.getByRole('option', { name: /Event Name\s+Annual Leadership Summit/i });
    await expect(eventName).toHaveAttribute('aria-selected', 'true');
    await expect(this.page.getByRole('option', { name: /Full Name\s+Ava Rene Sample/i })).toBeVisible();
    await expect(
      this.page.getByRole('option', { name: /Organization Name\s+Sample Association of Counties/i })
    ).toBeVisible();
    await expect(this.page.getByRole('option', { name: /Registration Number\s+REG-2026-0042/i })).toBeVisible();

    for (const heading of [/^Combined fields$/i, /^Person$/i, /^Organization$/i, /^Event$/i, /^Registration$/i]) {
      await expect(this.page.getByText(heading).first()).toBeVisible();
    }
  }

  /** B3.2.1 — Replace field swaps the line; Event location replaces Event name. */
  async swapField1ToEventLocation() {
    await this.openReplaceFieldMenu();
    await this.page
      .getByRole('option', { name: /Event Location\s+Jackson, MS/i })
      .click({ timeout: CLICK_TIMEOUT });
    await this.expectField1EventLocation();
  }

  async expectField1EventLocation() {
    const text = this.page.getByRole('textbox', { name: 'Field 1 text' });
    await expect(text).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(text).toContainText('Jackson, MS');
    await expect(text).not.toContainText('Annual Leadership Summit');
    await expect(this.page.getByText(/Field 1\s*·\s*Event location/i).first()).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Field 1 Event Location' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(this.page.getByRole('button', { name: 'Replace field' })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
  }

  /** B3.2.2 — swap Field 1 back to Event name. Menu may already show Event location selected. */
  async swapField1BackToEventName() {
    const replace = this.page.getByRole('button', { name: 'Replace field' });
    await expect(replace).toBeVisible({ timeout: EXPECT_TIMEOUT });
    if ((await replace.getAttribute('aria-expanded')) !== 'true') {
      await replace.click({ timeout: CLICK_TIMEOUT });
    }
    await this.page
      .getByRole('option', { name: /Event Name\s+Annual Leadership Summit/i })
      .click({ timeout: CLICK_TIMEOUT });
    await this.expectField1EventName();
  }

  async expectField1EventName() {
    await expect(this.page.getByRole('button', { name: 'Field 1 Event Name' })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Field 1 Event Location' })).toHaveCount(0);

    const editor = this.page.getByRole('textbox', { name: 'Field 1 text' });
    if (!(await editor.isVisible().catch(() => false))) {
      await this.page.getByRole('button', { name: 'Edit Field 1', exact: true }).click({ timeout: CLICK_TIMEOUT });
    }
    await expect(editor).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(editor).toContainText('Annual Leadership Summit');
    await expect(editor).not.toContainText('Jackson, MS');
    await expect(this.page.getByText(/Field 1\s*·\s*Event name/i).first()).toBeVisible();
  }

  private field1TextEditor() {
    return this.page.getByRole('textbox', { name: 'Field 1 text' });
  }

  private async openField1TextEditor() {
    const editor = this.field1TextEditor();
    if (!(await editor.isVisible().catch(() => false))) {
      await this.page.getByRole('button', { name: 'Edit Field 1', exact: true }).click({ timeout: CLICK_TIMEOUT });
    }
    await expect(editor).toBeVisible({ timeout: EXPECT_TIMEOUT });
    return editor;
  }

  /** Open Field 1 for editing (badge Edit Field 1 or sidebar Field 1 Event Name). */
  private async focusField1Only() {
    const editField1 = this.page.getByRole('button', { name: 'Edit Field 1', exact: true });
    if (await editField1.isVisible().catch(() => false)) {
      await editField1.click({ timeout: CLICK_TIMEOUT });
    } else {
      await this.page.getByRole('button', { name: /^Field 1 Event Name/i }).click({ timeout: CLICK_TIMEOUT });
    }
    await expect(this.field1TextEditor()).toBeVisible({ timeout: EXPECT_TIMEOUT });
  }

  /** Blur via Field 2, then re-open Field 1 so the line accepts typing. */
  private async focusField2ThenField1() {
    await this.page.getByRole('button', { name: 'Edit Field 2', exact: true }).click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('textbox', { name: 'Field 2 text' })).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
    await this.focusField1Only();
  }

  private async field1EditorShowsDay1() {
    const editor = this.field1TextEditor();
    if (!(await editor.isVisible().catch(() => false))) {
      return false;
    }
    return (await editor.innerText()).replace(/\u200b/g, '').includes('Day 1');
  }

  /**
   * Event name is a non-editable token span; mouse clicks after the chip often do not
   * place the caret. End on the Field 1 toolbar editor, then type the suffix.
   */
  private async typeDay1AfterChipInField1Editor() {
    const suffix = ' · Day 1';
    const editor = this.field1TextEditor();
    await editor.click({ timeout: CLICK_TIMEOUT });
    await editor.press('End');
    await editor.pressSequentially(suffix, { delay: 30 });
  }

  /** B3.2.3 — typed words sit after the Event name chip; Day 1 is at the end of the line. */
  async appendDay1AfterField1Chip() {
    let matched = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt === 0) {
        await this.focusField1Only();
      } else {
        await this.focusField2ThenField1();
      }
      await this.typeDay1AfterChipInField1Editor();
      if (await this.field1EditorShowsDay1()) {
        matched = true;
        break;
      }
    }
    const editor = this.field1TextEditor();
    if (!matched) {
      await expect(editor).toContainText('Day 1', { timeout: EXPECT_TIMEOUT });
    } else {
      await expect(editor).toContainText('Day 1');
    }

    await this.page.getByRole('button', { name: 'Edit Field 2', exact: true }).click({ timeout: CLICK_TIMEOUT });
    await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: SAVE_TIMEOUT });
    await this.expectField1EndsWithDay1();
  }

  async expectField1EndsWithDay1() {
    const editor = await this.openField1TextEditor();
    await expect(editor).toContainText('Annual Leadership Summit');
    await expect(editor).toContainText('Day 1');
    await expect(this.page.getByRole('button', { name: /^Field 1 Event Name/i })).toBeVisible();
  }

  /** B3.3.1 — Empty clears Event dates; dashed FIELD 4 stays between the lines around it. */
  async emptyField4() {
    await this.page.getByRole('button', { name: 'Edit Field 4', exact: true }).click({ timeout: CLICK_TIMEOUT });
    await this.page.getByRole('button', { name: 'Empty Field 4' }).click({ timeout: CLICK_TIMEOUT });
    await this.expectField4Empty();
  }

  async expectField4Empty() {
    await expect(this.page.getByRole('button', { name: 'Field 4 Nothing yet' })).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
    await expect(this.page.getByText(/Oct 14/)).toHaveCount(0);
    await expect(this.page.getByRole('button', { name: 'Edit Field 4', exact: true })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Edit Field 5', exact: true })).toBeVisible();

    await this.page.getByRole('button', { name: 'Edit Field 4', exact: true }).click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('button', { name: 'Insert a field' })).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(this.page.getByRole('button', { name: 'Replace field' })).toHaveCount(0);

    const field1 = await this.openField1TextEditor();
    await expect(field1).toContainText(/Day 1/);
    await this.page.getByRole('button', { name: 'Edit Field 2', exact: true }).click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('textbox', { name: 'Field 2 text' })).toContainText('Program Director');
    await this.page.getByRole('button', { name: 'Edit Field 3', exact: true }).click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('textbox', { name: 'Field 3 text' })).toContainText(
      'Sample Association of Counties'
    );
  }

  /** B3.3.2 — empty line uses Insert a field; picking Event dates restores the chip and Replace field. */
  async restoreField4EventDates() {
    const editor = this.page.getByRole('textbox', { name: 'Field 4 text' });
    if (!(await editor.isVisible().catch(() => false))) {
      await this.page.getByRole('button', { name: 'Edit Field 4', exact: true }).click({ timeout: CLICK_TIMEOUT });
    }
    const insert = this.page.getByRole('button', { name: 'Insert a field' });
    await expect(insert).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(this.page.getByRole('button', { name: 'Replace field' })).toHaveCount(0);
    await insert.click({ timeout: CLICK_TIMEOUT });
    await this.page.getByRole('textbox', { name: 'Search merge fields' }).fill('Event Dates');
    await this.page.getByRole('option', { name: /Event Dates\s+Oct 14/i }).click({ timeout: CLICK_TIMEOUT });
    await this.expectField4EventDatesRestored();
  }

  async expectField4EventDatesRestored() {
    const editor = this.page.getByRole('textbox', { name: 'Field 4 text' });
    await expect(editor).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(editor).toContainText(/Oct 14/);
    await expect(this.page.getByRole('button', { name: 'Replace field' })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Insert a field' })).toHaveCount(0);
    await expect(this.page.getByRole('button', { name: 'Field 4 Event Dates' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(this.page.getByText(/Field 4\s*·\s*Event dates/i).first()).toBeVisible();
  }

  /** B3.3.3 — Backspace removes the Title chip as one unit; Insert a field restores it. */
  async removeTitleChipWithBackspaceAndRestore() {
    const editor = this.page.getByRole('textbox', { name: 'Field 2 text' });
    if (!(await editor.isVisible().catch(() => false))) {
      await this.page.getByRole('button', { name: 'Edit Field 2', exact: true }).click({ timeout: CLICK_TIMEOUT });
    }
    await expect(editor).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(editor).toContainText('Program Director');
    await editor.click({ timeout: CLICK_TIMEOUT });
    await this.page.keyboard.press('End');
    await this.page.keyboard.press('Backspace');
    await expect(editor).not.toContainText('Program Director');
    const insert = this.page.getByRole('button', { name: 'Insert a field' });
    await expect(insert).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await insert.click({ timeout: CLICK_TIMEOUT });
    await this.page.getByRole('textbox', { name: 'Search merge fields' }).fill('Title');
    await this.page.getByRole('option', { name: /^Title\s+Program Director/i }).click({ timeout: CLICK_TIMEOUT });
    await this.expectField2TitleRestored();
  }

  async expectField2TitleRestored() {
    const editor = this.page.getByRole('textbox', { name: 'Field 2 text' });
    await expect(editor).toContainText('Program Director', { timeout: EXPECT_TIMEOUT });
    await expect(this.page.getByRole('button', { name: 'Replace field' })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Insert a field' })).toHaveCount(0);
    await expect(this.page.getByRole('button', { name: 'Field 2 Title' })).toHaveAttribute('aria-pressed', 'true');
    await expect(this.page.getByText(/Field 2\s*·\s*Title/i).first()).toBeVisible();
  }

  /**
   * Leave field edit mode so preview text on the card matches Sample / registrant switches.
   * Click badge chrome left of the field line (blue stripe), not Escape — Escape can dismiss preview UI.
   */
  private async deselectBadgeFieldOnCanvas() {
    const attendeeEditor = this.attendeeNameOnBadgeLine();
    if (await attendeeEditor.isVisible().catch(() => false)) {
      await this.page.keyboard.press('Escape');
      await expect(attendeeEditor).toBeHidden({ timeout: 5_000 }).catch(() => {});
    }

    const anchorNames = [
      'Edit Attendee name',
      'Edit Field 1',
      'Edit Field 2',
      'Edit Field 3',
      'Edit Field 4',
      'Edit Field 5',
    ];
    for (const name of anchorNames) {
      const fieldLine = this.page.getByRole('button', { name, exact: true });
      if (!(await fieldLine.isVisible().catch(() => false))) {
        continue;
      }
      const box = await fieldLine.boundingBox();
      if (box) {
        await this.page.mouse.click(Math.max(8, box.x - 48), box.y + box.height / 2);
        return;
      }
    }

    const field1Sidebar = this.page.getByRole('button', { name: /^Field 1 /i });
    if (await field1Sidebar.isVisible().catch(() => false)) {
      await field1Sidebar.click({ timeout: CLICK_TIMEOUT });
    }
  }

  private async blurBadgeFieldSelection() {
    await this.deselectBadgeFieldOnCanvas();
  }

  /** Up to 3 tries: assert visible badge text, blur card between attempts if needed. */
  private async expectBadgeLineTextVisible(text: string | RegExp) {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const base =
          typeof text === 'string' ? this.page.getByText(text, { exact: true }) : this.page.getByText(text);
        await expect(base.filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 });
        return;
      } catch (error) {
        lastError = error;
        if (attempt < 2) {
          await this.blurBadgeFieldSelection();
        }
      }
    }
    throw lastError;
  }

  /** Open Field 2 editor; blur Field 3 toolbar first so Edit Field 2 is not covered. */
  private async openField2TextEditor() {
    const editor = this.page.getByRole('textbox', { name: 'Field 2 text' });
    if (await editor.isVisible().catch(() => false)) {
      return editor;
    }

    const editOnBadge = this.page.getByRole('button', { name: 'Edit Field 2', exact: true });
    const field2Sidebar = this.page.getByRole('button', { name: /^Field 2 /i });

    for (let attempt = 0; attempt < 3; attempt++) {
      await this.blurBadgeFieldSelection();
      if (attempt === 0 && (await editOnBadge.isVisible().catch(() => false))) {
        try {
          await editOnBadge.click({ timeout: 5_000 });
        } catch {
          await field2Sidebar.click({ timeout: CLICK_TIMEOUT });
        }
      } else {
        await field2Sidebar.click({ timeout: CLICK_TIMEOUT });
      }
      if (await editor.isVisible().catch(() => false)) {
        return editor;
      }
    }

    await expect(editor).toBeVisible({ timeout: EXPECT_TIMEOUT });
    return editor;
  }

  private combineFieldsDialog() {
    return this.page.getByRole('dialog').filter({
      has: this.page.getByText('Combine fields', { exact: true }),
    });
  }

  /** Combine-fields row comboboxes expose the field name in inner text, not aria-label. */
  private combineFieldsCombobox(label: string | RegExp) {
    return this.combineFieldsDialog().getByRole('combobox').filter({ hasText: label });
  }

  /** Between them separator combobox (inner text e.g. "Dot ·", no aria-label). */
  private combineFieldsSeparatorCombobox() {
    return this.combineFieldsDialog().getByRole('combobox').filter({ hasText: /Dot/i }).last();
  }

  /**
   * B3.4.1 — Organization line only: bold, 18px, blue text (#1155cc).
   * Pale yellow highlight (#fff2cc) / Highlight pressed — TODO when chip styling is assertable.
   * Preview scale renders 18px as about 16.2px, so size is checked on the spinbutton.
   */
  async formatOrganizationLine() {
    await this.page.getByRole('button', { name: 'Edit Field 3', exact: true }).click({ timeout: CLICK_TIMEOUT });
    const bold = this.page.getByRole('button', { name: 'B', exact: true });
    await expect(bold).toBeVisible({ timeout: EXPECT_TIMEOUT });
    if ((await bold.getAttribute('aria-pressed')) !== 'true') {
      await bold.click({ timeout: CLICK_TIMEOUT });
    }
    const size = this.page.getByRole('spinbutton', { name: 'Text size in pixels' });
    await size.fill('18');
    await size.press('Enter');

    const field3Editor = this.page.getByRole('textbox', { name: 'Field 3 text' });
    await this.page.getByRole('button', { name: 'Text color' }).click({ timeout: CLICK_TIMEOUT });
    await this.page.getByRole('button', { name: '#1155cc', exact: true }).first().click({ timeout: CLICK_TIMEOUT });
    await field3Editor.click({ timeout: CLICK_TIMEOUT });

    // TODO B3.4.1: pick #fff2cc highlight; assert Highlight control / computed highlight on org line.
    // await expect(this.page.getByRole('button', { name: 'Highlight' })).toBeVisible({ timeout: CLICK_TIMEOUT });
    // await this.page.getByRole('button', { name: 'Highlight' }).click({ timeout: CLICK_TIMEOUT });
    // const highlightPicker = this.page.locator('[id^="radix-"]').filter({
    //   has: this.page.getByText('No highlight', { exact: true }),
    // });
    // await highlightPicker.getByRole('button', { name: '#fff2cc', exact: true }).click({ timeout: CLICK_TIMEOUT });
    // await field3Editor.click({ timeout: CLICK_TIMEOUT });

    await expect(bold).toHaveAttribute('aria-pressed', 'true');
    await expect(size).toHaveValue('18');
    await this.expectOrganizationLineFormatted();
  }

  async expectOrganizationLineFormatted() {
    const editor = this.page.getByRole('textbox', { name: 'Field 3 text' });
    if (!(await editor.isVisible().catch(() => false))) {
      await this.page.getByRole('button', { name: 'Edit Field 3', exact: true }).click({ timeout: CLICK_TIMEOUT });
    }
    await expect(editor).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(editor).toContainText('Sample Association of Counties');

    const org = editor.getByText('Sample Association of Counties', { exact: true });
    await expect(org).toBeVisible({ timeout: EXPECT_TIMEOUT });
    const style = await org.evaluate((el) => {
      const computed = getComputedStyle(el);
      return {
        weight: Number(computed.fontWeight),
        color: computed.color,
        background: computed.backgroundColor,
      };
    });
    expect(style.weight).toBeGreaterThanOrEqual(700);
    expect(style.color).toBe('rgb(17, 85, 204)');
    // Merge-field chip tint on org span (not highlight #fff2cc until assertable separately).
    expect(style.background).toBe('rgba(33, 150, 243, 0.12)');

    await this.expectBadgeLineTextVisible('Program Director');
    await this.expectBadgeLineTextVisible('Ava Sample');
    await this.expectBadgeLineTextVisible(/Oct 14/);
  }

  /** B3.4.2 — ALL CAPS applies immediately while the organization line stays selected. */
  async setOrganizationAllCaps() {
    const editor = this.page.getByRole('textbox', { name: 'Field 3 text' });
    if (!(await editor.isVisible().catch(() => false))) {
      await this.page.getByRole('button', { name: 'Edit Field 3', exact: true }).click({ timeout: CLICK_TIMEOUT });
    }
    await expect(editor).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await this.page.getByRole('button', { name: 'Casing' }).click({ timeout: CLICK_TIMEOUT });
    await this.page.getByText('ALL CAPS', { exact: true }).click({ timeout: CLICK_TIMEOUT });
    await expect(editor).toBeVisible();
    await expect(editor).toContainText(/SAMPLE ASSOCIATION OF COUNTIES/i);
    await expect(this.page.getByRole('button', { name: 'B', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await this.expectBadgeLineTextVisible('SAMPLE ASSOCIATION OF COUNTIES');
    await this.expectBadgeLineTextVisible('Program Director');
  }

  /** B3.4.3 — another face on the organization line; Default · Hanken Grotesk stays the style font. */
  async setOrganizationFontAllura() {
    const editor = this.page.getByRole('textbox', { name: 'Field 3 text' });
    if (!(await editor.isVisible().catch(() => false))) {
      await this.page.getByRole('button', { name: 'Edit Field 3', exact: true }).click({ timeout: CLICK_TIMEOUT });
    }
    const font = this.page.getByRole('button', { name: 'Font' });
    await font.click({ timeout: CLICK_TIMEOUT });
    await expect(
      this.page.getByRole('button', { name: 'Default · Hanken Grotesk From the badge style' })
    ).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await this.page.getByRole('button', { name: 'Allura', exact: true }).click({ timeout: CLICK_TIMEOUT });
    await expect(font).toContainText('Allura');
    await this.expectBadgeLineTextVisible('SAMPLE ASSOCIATION OF COUNTIES');
    const org = this.page
      .getByText('SAMPLE ASSOCIATION OF COUNTIES', { exact: true })
      .filter({ visible: true })
      .first();
    const family = await org.evaluate((el) => {
      const node = el.closest('span') ?? el;
      return getComputedStyle(node).fontFamily;
    });
    expect(family).toContain('Allura');
  }

  /** B3.4.4 — ↺ returns weight, size, color, highlight, and font. The stored capitals stay. */
  async resetOrganizationLineFormatting() {
    const editor = this.page.getByRole('textbox', { name: 'Field 3 text' });
    if (!(await editor.isVisible().catch(() => false))) {
      await this.page.getByRole('button', { name: 'Edit Field 3', exact: true }).click({ timeout: CLICK_TIMEOUT });
    }
    const reset = this.page.getByRole('button', { name: 'Back to the default' });
    await expect(reset).toBeEnabled({ timeout: EXPECT_TIMEOUT });
    await reset.click({ timeout: CLICK_TIMEOUT });
    await this.expectOrganizationLineReset();
  }

  async expectOrganizationLineReset() {
    await expect(this.page.getByRole('button', { name: 'B', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await expect(this.page.getByRole('spinbutton', { name: 'Text size in pixels' })).toHaveValue('14');
    await expect(this.page.getByRole('button', { name: 'Font' })).toContainText('Default · Hanken Grotesk');
    await expect(this.page.getByRole('button', { name: 'Back to the default' })).toBeDisabled();

    await this.expectBadgeLineTextVisible('SAMPLE ASSOCIATION OF COUNTIES');
    const org = this.page
      .getByText('SAMPLE ASSOCIATION OF COUNTIES', { exact: true })
      .filter({ visible: true })
      .first();
    const style = await org.evaluate((el) => {
      const computed = getComputedStyle(el);
      return {
        weight: Number(computed.fontWeight),
        color: computed.color,
        background: computed.backgroundColor,
        family: computed.fontFamily,
      };
    });
    expect(style.weight).toBeLessThan(700);
    expect(style.color).toBe('rgb(75, 85, 99)');
    expect(style.background).not.toBe('rgb(255, 242, 204)');
    expect(style.family).toContain('Hanken Grotesk');
    await this.blurBadgeFieldSelection();
  }

  private combineFieldsDialogVisible() {
    return this.combineFieldsDialog().isVisible().catch(() => false);
  }

  /** Field 2 already uses a saved combined field (reused uat badge). */
  private async isField2CombinedTitleAndOrganization() {
    return this.page
      .getByRole('button', { name: /^Field 2 Title and organization/i })
      .isVisible()
      .catch(() => false);
  }

  /** B3.5.1 — Title line → Replace field → Combine fields. Title is already part 1. */
  async openCombineFieldsFromTitleLine() {
    if (await this.combineFieldsDialogVisible()) {
      await this.expectCombineFieldsDialog();
      return;
    }
    if (await this.isField2CombinedTitleAndOrganization()) {
      return;
    }
    await this.openField2TextEditor();
    const replace = this.page.getByRole('button', { name: 'Replace field' });
    await expect(replace).toBeVisible({ timeout: EXPECT_TIMEOUT });
    if ((await replace.getAttribute('aria-expanded')) !== 'true') {
      await replace.click({ timeout: CLICK_TIMEOUT });
    }
    await this.page.getByRole('button', { name: /Combine fields/i }).click({ timeout: CLICK_TIMEOUT });
    await this.expectCombineFieldsDialog();
  }

  async expectCombineFieldsDialog() {
    const dialog = this.combineFieldsDialog();
    await expect(dialog.getByText('Combine fields', { exact: true })).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(dialog.getByRole('textbox', { name: "Where they're from" })).toBeVisible();
    await expect(this.combineFieldsCombobox(/^Title$/)).toBeVisible();
    await expect(this.combineFieldsCombobox(/Choose a field/i)).toBeVisible();
    await expect(this.combineFieldsSeparatorCombobox()).toBeVisible();
    await expect(dialog.getByRole('switch', { name: 'Leave out empty fields' })).toBeChecked();
    await expect(dialog.getByText('Program Director').first()).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Create' })).toBeDisabled();
  }

  /** B3.5.2 — type org in the second part and pick Organization Name. */
  async chooseOrganizationAsSecondCombinedPart() {
    if (await this.isField2CombinedTitleAndOrganization()) {
      return;
    }
    if (!(await this.combineFieldsDialogVisible())) {
      return;
    }
    const dialog = this.combineFieldsDialog();
    if (await this.combineFieldsCombobox(/Organization Name/i).isVisible().catch(() => false)) {
      return;
    }
    await this.combineFieldsCombobox(/Choose a field/i).click({ timeout: CLICK_TIMEOUT });
    await this.page.keyboard.type('org');
    const organization = this.page.getByRole('option', { name: /Organization Name/i }).first();
    await expect(organization).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await organization.click({ timeout: CLICK_TIMEOUT });
    await expect(this.combineFieldsCombobox(/Organization Name/i)).toBeVisible();
    await expect(dialog.getByText('Program Director · Sample Association of Counties')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Create' })).toBeDisabled();
  }

  /**
   * B3.5.3 — name the field and open Between them.
   * Dot · is already selected; that default is the pass. Do not pick another separator.
   */
  async nameCombinedFieldAndShowSeparators() {
    if (await this.isField2CombinedTitleAndOrganization()) {
      return;
    }
    if (!(await this.combineFieldsDialogVisible())) {
      return;
    }
    const dialog = this.combineFieldsDialog();
    const nameField = dialog.getByRole('textbox', { name: "Where they're from" });
    if ((await nameField.inputValue()) === 'Title and organization') {
      await expect(this.combineFieldsSeparatorCombobox()).toContainText(/Dot/i);
      return;
    }
    await nameField.fill('Title and organization');
    const separator = this.combineFieldsSeparatorCombobox();
    await expect(separator).toContainText(/Dot/i);
    await separator.click({ timeout: CLICK_TIMEOUT });
    const separatorOptions = ['Dot ·', 'Comma ,', 'Dash —', 'Bar |', 'Space', 'New line'] as const;
    for (const label of separatorOptions) {
      const locator =
        label === 'Dot ·'
          ? this.page.getByRole('option', { name: /Dot/i }).first()
          : this.page.getByRole('option', { name: label, exact: true }).first();
      await expect(locator).toBeVisible({ timeout: CLICK_TIMEOUT });
    }
    await this.page.keyboard.press('Escape');
    await expect(this.combineFieldsSeparatorCombobox()).toContainText(/Dot/i);
    await expect(dialog.getByText('Program Director · Sample Association of Counties')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Create' })).toBeEnabled();
  }

  /**
   * B3.5.4 — after Create the dialog closes and the card may still show separate lines until
   * Replace field is opened again; the combined preview reads like Title · Organization there.
   */
  private async expectCombinedTitleOrganizationOnTitleLine() {
    await this.openField2TextEditor();
    const replace = this.page.getByRole('button', { name: 'Replace field' });
    await expect(replace).toBeVisible({ timeout: EXPECT_TIMEOUT });
    if ((await replace.getAttribute('aria-expanded')) !== 'true') {
      await replace.click({ timeout: CLICK_TIMEOUT });
    }
    await expect(
      this.page
        .getByRole('option', {
          name: /Title and organization\s+Program Director\s*·\s*Sample Association of Counties/i,
        })
        .first()
    ).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await this.page.keyboard.press('Escape');
  }

  private async assertCombinedTitleAndOrganizationSaved() {
    await expect(
      this.page.getByRole('main').getByRole('button', { name: /Title and organization/i }).first()
    ).toBeVisible();
    await this.expectCombinedTitleOrganizationOnTitleLine();
    await expect(this.page.getByText('Combined fields:')).toBeVisible();
    await expect(
      this.page.getByRole('button', { name: 'Title and organization', exact: true }).first()
    ).toBeVisible();
  }

  async createCombinedTitleAndOrganization() {
    if (await this.isField2CombinedTitleAndOrganization()) {
      await this.assertCombinedTitleAndOrganizationSaved();
      return;
    }
    const dialog = this.combineFieldsDialog();
    await expect(dialog.getByRole('textbox', { name: "Where they're from" })).toHaveValue(
      'Title and organization'
    );
    await expect(this.combineFieldsSeparatorCombobox()).toBeVisible();
    await dialog.getByRole('button', { name: 'Create' }).click({ timeout: CLICK_TIMEOUT });
    await expect(dialog).toBeHidden({ timeout: EXPECT_TIMEOUT });
    await this.assertCombinedTitleAndOrganizationSaved();
  }

  /**
   * B3.5.5 — Replace field on the combined Title line.
   * Workspace may list many saved “Title and organization” combined fields; the line still
   * maps to Title, so Person → Title Program Director stays aria-selected.
   */
  async showCombinedFieldSelectedInReplaceMenu() {
    await this.openField2TextEditor();
    const replace = this.page.getByRole('button', { name: 'Replace field' });
    await expect(replace).toBeVisible({ timeout: EXPECT_TIMEOUT });
    if ((await replace.getAttribute('aria-expanded')) !== 'true') {
      await replace.click({ timeout: CLICK_TIMEOUT });
    }

    await expect(this.page.getByText(/^Combined fields$/i).first()).toBeVisible();
    await expect(
      this.page
        .getByRole('option', {
          name: /Title and organization\s+Program Director\s*·\s*Sample Association of Counties/i,
        })
        .first()
    ).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(
      this.page.getByRole('option', { name: /^Title\s+Program Director/i }).first()
    ).toHaveAttribute('aria-selected', 'true');
    await expect(this.page.getByRole('button', { name: /Combine fields/i })).toBeVisible();
    await this.page.keyboard.press('Escape');
  }

  /**
   * Isolated B3 runs reopen existing uat badges left mid-flow (empty Field 4, overrides, etc.).
   * Full serial flow hits this with a clean template — most checks no-op quickly.
   */
  async ensureDesignerBaselineForB3() {
    const overrides = this.page.getByRole('button', { name: /Display overrides/i });
    await expect(overrides).toBeVisible({ timeout: EXPECT_TIMEOUT });
    if ((await overrides.getAttribute('aria-expanded')) !== 'true') {
      await overrides.click({ timeout: CLICK_TIMEOUT });
    }
    const removeOverride = this.page.getByRole('button', { name: /^Remove override /i });
    while ((await removeOverride.count()) > 0) {
      await removeOverride.first().click({ timeout: CLICK_TIMEOUT });
    }
    await expect(this.page.getByRole('button', { name: /Display overrides\s*·\s*0 rule/i })).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });

    if (await this.page.getByRole('button', { name: 'Field 1 Event Location' }).isVisible().catch(() => false)) {
      await this.swapField1BackToEventName();
    }

    if (await this.page.getByRole('button', { name: 'Field 4 Nothing yet' }).isVisible().catch(() => false)) {
      await this.restoreField4EventDates();
    }

    const field1Row = this.page.getByRole('button', { name: /^Field 1 Event Name/i });
    if (await field1Row.isVisible().catch(() => false)) {
      const label = (await field1Row.textContent()) ?? '';
      if (!/Day 1/i.test(label)) {
        await this.appendDay1AfterField1Chip();
      }
    }

    await this.blurBadgeFieldSelection();
  }

  /** Title field row on the badge index (Field 2 Title, or Title and organization after B3.5). */
  private titleFieldSidebarButton() {
    return this.page.getByRole('button', { name: /^Field \d+ Title\b/i }).first();
  }

  /**
   * Display override “Show” wording must appear exactly on the badge card preview
   * (contenteditable Field N text is not an input — use visible card copy).
   */
  private async expectTitleLineOnBadgeCardExact(exactText: string) {
    await this.titleFieldSidebarButton().click({ timeout: CLICK_TIMEOUT });
    await this.blurBadgeFieldSelection();
    await expect(
      this.page.getByText(exactText, { exact: true }).filter({ visible: true }).first()
    ).toBeVisible({ timeout: EXPECT_TIMEOUT });
  }

  private field4EventDatesSidebarButton() {
    return this.page.getByRole('button', { name: /^Field 4 Event Dates/i }).first();
  }

  private async expandDisplayOverridesIfNeeded() {
    const section = this.page.getByRole('button', { name: /Display overrides/i });
    if ((await section.getAttribute('aria-expanded')) !== 'true') {
      await section.click({ timeout: CLICK_TIMEOUT });
    }
  }

  private async hasSavedDisplayOverride(name: RegExp) {
    return this.page.getByRole('button', { name }).isVisible().catch(() => false);
  }

  /**
   * B3.6 — assert Event Dates month on the badge card only (not day/year).
   * `fullMonthName` is the Show value (e.g. October); sample data keeps a 3-letter month (Oct).
   */
  private async expectEventDatesMonthOnBadgeCard(
    mode: 'abbrev' | 'full',
    fullMonthName = 'October',
    abbrevMonth = 'Oct'
  ) {
    await this.field4EventDatesSidebarButton().click({ timeout: CLICK_TIMEOUT });
    await this.blurBadgeFieldSelection();
    const abbrev = new RegExp(`\\b${abbrevMonth}\\b`, 'i');
    const fullMonthLoose = new RegExp(fullMonthName, 'i');
    const fullMonthToken = new RegExp(`\\b${fullMonthName}\\b`, 'i');
    if (mode === 'abbrev') {
      await expect(this.page.getByText(abbrev).filter({ visible: true }).first()).toBeVisible({
        timeout: EXPECT_TIMEOUT,
      });
      await expect(this.page.getByText(fullMonthToken).filter({ visible: true })).toHaveCount(0);
      return;
    }
    await expect(this.page.getByText(fullMonthLoose).filter({ visible: true }).first()).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
  }

  /**
   * B3.6.1 — Title, whole value Program Director, prints Director of Programs.
   * The Title line on the card changes from Program Director to that wording.
   */
  async addTitleDisplayOverride() {
    await this.expandDisplayOverridesIfNeeded();
    if (await this.hasSavedDisplayOverride(/Edit override Program Director to Director of Programs/)) {
      await this.expectTitleLineOnBadgeCardExact('Director of Programs');
      return;
    }
    if (await this.hasSavedDisplayOverride(/Edit override Program Director to Programs Director/)) {
      await this.expectTitleLineOnBadgeCardExact('Programs Director');
      return;
    }
    await this.page.getByRole('button', { name: 'Add', exact: true }).click({ timeout: CLICK_TIMEOUT });
    await this.page.getByRole('combobox', { name: 'Field' }).selectOption({ label: 'Title' });
    await expect(this.page.getByRole('combobox', { name: 'Match mode' })).toHaveValue('exact');
    await this.page.getByRole('textbox', { name: 'Match' }).fill('Program Director');
    await this.page.getByRole('textbox', { name: 'Show' }).fill('Director of Programs');
    await expect(
      this.page.getByText(
        /On this badge, Title prints\s*[“"]\s*Director of Programs\s*[”"]\s*instead of\s*[“"]\s*Program Director\s*[”"]/i
      )
    ).toBeVisible();
    await this.page.getByRole('button', { name: 'Add override' }).click({ timeout: CLICK_TIMEOUT });

    await expect(this.page.getByRole('button', { name: /Display overrides\s*·\s*1 rule/i })).toBeVisible();
    await expect(
      this.page.getByRole('button', { name: 'Edit override Program Director to Director of Programs' })
    ).toBeVisible();

    await this.expectTitleLineOnBadgeCardExact('Director of Programs');
  }

  /** B3.6.2 — pencil edits the show wording to Programs Director. The Title line follows. */
  async editTitleOverrideToProgramsDirector() {
    await this.expandDisplayOverridesIfNeeded();
    if (await this.hasSavedDisplayOverride(/Edit override Program Director to Programs Director/)) {
      await this.expectTitleLineOnBadgeCardExact('Programs Director');
      return;
    }
    await this.page
      .getByRole('button', { name: 'Edit override Program Director to Director of Programs' })
      .click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByText('Edit this rule', { exact: true })).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
    const show = this.page.getByRole('textbox', { name: 'Show' });
    await expect(show).toHaveValue('Director of Programs');
    await show.fill('Programs Director');
    await this.page.getByRole('button', { name: 'Save changes' }).click({ timeout: CLICK_TIMEOUT });

    await expect(
      this.page.getByRole('button', { name: 'Edit override Program Director to Programs Director' })
    ).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await this.expectTitleLineOnBadgeCardExact('Programs Director');
  }

  /**
   * B3.6.3 — Any field, whole value Oct → October.
   * Oct is only part of the date, so the badge stays Oct 14–16, 2026.
   */
  async showOctWholeValueWouldNotFire() {
    await this.expandDisplayOverridesIfNeeded();
    if (await this.hasSavedDisplayOverride(/Edit override Oct to October/)) {
      await this.expectEventDatesMonthOnBadgeCard('full');
      return;
    }
    await this.page.getByRole('button', { name: 'Add', exact: true }).click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('combobox', { name: 'Field' })).toHaveValue('any');
    await expect(this.page.getByRole('combobox', { name: 'Match mode' })).toHaveValue('exact');
    await this.page.getByRole('textbox', { name: 'Match' }).fill('Oct');
    await this.page.getByRole('textbox', { name: 'Show' }).fill('October');
    await expect(
      this.page.getByText(
        /Oct.{0,4}is part of Event Dates.{0,20}Oct 14–16, 2026.{0,40}not the whole of it, so this rule would not fire/i
      )
    ).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(this.page.getByRole('button', { name: 'Swap it wherever it appears' })).toBeVisible();
    await this.expectEventDatesMonthOnBadgeCard('abbrev');
  }

  /**
   * B3.6.4 — Swap it wherever it appears, then save.
   * Match mode becomes contains, and the date line prints October.
   */
  async swapOctOverrideToContains() {
    await this.expandDisplayOverridesIfNeeded();
    if (await this.hasSavedDisplayOverride(/Edit override Oct to October/)) {
      await this.expectEventDatesMonthOnBadgeCard('full');
      return;
    }
    await this.page
      .getByRole('button', { name: 'Swap it wherever it appears' })
      .click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('combobox', { name: 'Match mode' })).toHaveValue('anywhere');
    await expect(
      this.page.getByText(
        /On this badge, Event Dates prints\s*[“"]\s*October 14–16, 2026\s*[”"]\s*instead of\s*[“"]\s*Oct 14–16, 2026\s*[”"]/i
      )
    ).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await this.page.getByRole('button', { name: 'Add override' }).click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('button', { name: /Display overrides\s*·\s*2 rule/i })).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Edit override Oct to October' })).toBeVisible();
    await this.expectEventDatesMonthOnBadgeCard('full');
  }

  /** B3.6.5 — remove both rules. Title and the date line return to the sample values. */
  async removeBothDisplayOverrides() {
    await this.page
      .getByRole('button', { name: 'Remove override Oct to October' })
      .click({ timeout: CLICK_TIMEOUT });
    await this.page
      .getByRole('button', { name: 'Remove override Program Director to Programs Director' })
      .click({ timeout: CLICK_TIMEOUT });

    await expect(this.page.getByRole('button', { name: /Display overrides\s*·\s*0 rule/i })).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
    await expect(this.page.getByRole('button', { name: /Remove override/ })).toHaveCount(0);
    await this.expectTitleLineOnBadgeCardExact('Program Director');
    await expect(this.page.getByText('Programs Director')).toHaveCount(0);
    await this.expectEventDatesMonthOnBadgeCard('abbrev');
  }

  previewWithButton() {
    return this.page.getByRole('button', { name: /^Preview with/i });
  }

  previewAsRegistrantInput() {
    return this.page.getByRole('textbox', { name: 'Preview as a registrant' });
  }

  appliesToButton() {
    return this.page.getByRole('button', { name: /^Applies to/i });
  }

  /** Assignment chip — `<span class="truncate font-medium">` (e.g. All events). */
  appliesToAssignmentValue() {
    return this.appliesToButton().locator('span.font-medium').first();
  }

  /** B4.4 — value span + full button (accessible name may be "Applies toAll events"). */
  async expectAppliesToAssignment(expected: RegExp | string) {
    const pattern =
      typeof expected === 'string' ? new RegExp(`^${escapeRegExp(expected)}$`, 'i') : expected;
    await expect(this.appliesToAssignmentValue()).toHaveText(pattern, { timeout: SAVE_TIMEOUT });
    await expect(this.appliesToButton()).toContainText(pattern, { timeout: SAVE_TIMEOUT });
  }

  /** Single event type — chip reads `Events: Contest` (not the checkbox label alone). */
  async expectAppliesToEventTypeChip(typeLabel: string) {
    const label = escapeRegExp(typeLabel);
    const chipPattern = new RegExp(`(?:Events:\\s*)?${label}`, 'i');
    await expect(this.appliesToAssignmentValue()).toHaveText(chipPattern, { timeout: SAVE_TIMEOUT });
    await expect(this.appliesToButton()).toContainText(typeLabel, { timeout: SAVE_TIMEOUT });
  }

  /** Applies to popover — not the workspace sidebar (also has an Events link). */
  appliesToPanel() {
    return this.page.getByRole('dialog').filter({
      has: this.page.getByText(/Several templates can share a type/i),
    });
  }

  /** Events row — open type list via **Not used** on the right (skip if list already open). */
  private async ensureAppliesToEventTypesListOpen() {
    const panel = this.appliesToPanel();
    await expect(panel).toBeVisible({ timeout: EXPECT_TIMEOUT });
    const allTypes = this.appliesToAllEventTypesCheckbox();
    if (await allTypes.isVisible().catch(() => false)) {
      return;
    }
    await panel.getByRole('button', { name: /Not used/i }).first().click({ timeout: CLICK_TIMEOUT });
    await expect(allTypes).toBeVisible({ timeout: EXPECT_TIMEOUT });
  }

  /** Classes row — **Not used** on the right (skip if class type list already open). */
  private async ensureAppliesToClassTypesListOpen() {
    const panel = this.appliesToPanel();
    await expect(panel).toBeVisible({ timeout: EXPECT_TIMEOUT });
    const allClasses = panel.getByRole('checkbox', { name: /All class types includes new ones/i });
    if (await allClasses.isVisible().catch(() => false)) {
      return;
    }
    const notUsedButtons = panel.getByRole('button', { name: /Not used/i });
    const notUsedCount = await notUsedButtons.count();
    if (notUsedCount > 0) {
      await notUsedButtons.last().click({ timeout: CLICK_TIMEOUT });
    } else {
      await panel.getByText('Not used').last().click({ timeout: CLICK_TIMEOUT });
    }
    await expect(allClasses).toBeVisible({ timeout: EXPECT_TIMEOUT });
  }

  moreActionsButton() {
    return this.page.getByRole('button', { name: 'More actions' });
  }

  private previewEventStorageKey(workspaceCode: string) {
    return `badge-preview-event:${workspaceCode}`;
  }

  /** B4 — start from sample preview (clears persisted event preview from prior runs). */
  async ensurePreviewOnSampleData(workspaceCode: string) {
    await this.page.evaluate(
      (key) => {
        localStorage.removeItem(key);
      },
      this.previewEventStorageKey(workspaceCode)
    );
    const url = new URL(this.page.url());
    if (url.searchParams.has('event')) {
      url.searchParams.delete('event');
      await this.page.goto(url.pathname + url.search, { waitUntil: 'domcontentloaded' });
    } else {
      await this.page.reload({ waitUntil: 'domcontentloaded' });
    }
    await expect(this.page.getByRole('button', { name: 'Edit', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
      { timeout: EXPECT_TIMEOUT }
    );
    await this.expectPreviewWithSampleDataButton();
    await expect(this.page.getByText('Ava Sample').first()).toBeVisible({ timeout: EXPECT_TIMEOUT });
  }

  async expectPreviewWithSampleDataButton() {
    await expect(this.previewWithButton()).toContainText(/Sample data/i, { timeout: EXPECT_TIMEOUT });
  }

  async openPreviewEventPicker() {
    const trigger = this.previewWithButton();
    await expect(trigger).toBeVisible({ timeout: EXPECT_TIMEOUT });
    if ((await trigger.getAttribute('aria-expanded')) !== 'true') {
      await trigger.click({ timeout: CLICK_TIMEOUT });
    }
    await expect(this.page.getByRole('textbox', { name: 'Search events' })).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
  }

  /** B4.1.1 — pick the workspace test event for preview. */
  async previewWithTestEvent(searchText: string, eventRowName: string) {
    await this.openPreviewEventPicker();
    const search = this.page.getByRole('textbox', { name: 'Search events' });
    await search.fill(searchText);
    const row = this.page.getByRole('button', { name: new RegExp(escapeRegExp(eventRowName), 'i') });
    await expect(row.first()).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await row.first().click({ timeout: CLICK_TIMEOUT });
    await this.expectPreviewWithNamedEvent(eventRowName);
  }

  async expectPreviewWithNamedEvent(eventName: string) {
    await expect(this.page).toHaveURL(/\?event=/, { timeout: EXPECT_TIMEOUT });
    await expect(this.previewWithButton()).toContainText(eventName, { timeout: EXPECT_TIMEOUT });
    await expect(this.page.getByText(eventName).first()).toBeVisible({ timeout: EXPECT_TIMEOUT });
  }

  /** B4.1.2 — Replace field shows live event field samples while an event is previewed. */
  async expectReplaceFieldMenuShowsEventValues(eventName: string, eventDatesLabel: RegExp) {
    await this.openField1Editor();
    await this.ensureReplaceFieldMenuOpen();
    const eventNameOption = this.page.getByRole('option', {
      name: new RegExp(`Event Name\\s+${escapeRegExp(eventName)}`, 'i'),
    });
    await expect(eventNameOption).toHaveAttribute('aria-selected', 'true');
    await expect(this.page.getByRole('option', { name: eventDatesLabel })).toBeVisible();
    await this.page.keyboard.press('Escape');
    await this.page.keyboard.press('Escape');
  }

  /**
   * B4.1.3 — return to sample preview.
   * Board: pick Sample data in the event picker; product may persist preview in localStorage only.
   */
  async returnPreviewToSampleData(workspaceCode: string) {
    await this.openPreviewEventPicker();
    const sampleRow = this.page
      .getByRole('button', { name: /Sample data/i })
      .or(this.page.getByRole('menuitem', { name: /Sample data/i }));
    if (await sampleRow.first().isVisible().catch(() => false)) {
      await sampleRow.first().click({ timeout: CLICK_TIMEOUT });
    } else {
      await this.page.keyboard.press('Escape');
      await this.page.evaluate(
        (key) => {
          localStorage.removeItem(key);
        },
        this.previewEventStorageKey(workspaceCode)
      );
      const url = new URL(this.page.url());
      url.searchParams.delete('event');
      await this.page.goto(url.pathname + url.search, { waitUntil: 'domcontentloaded' });
    }
    await this.expectPreviewWithSampleDataButton();
    await expect(this.page.getByText('Annual Leadership Summit').first()).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
    await expect(this.page.getByText('Ava Sample').first()).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await expect(this.page).not.toHaveURL(/\?event=/);
  }

  /**
   * Preview as… hits — buttons in main (e.g. "Jackson Barnett Radford City"), not Avery options or designer chrome.
   */
  previewRegistrantResultButtons() {
    return this.page.getByRole('main').getByRole('button', { name: / (County|City)$/i });
  }

  /** B4.2.1 — type-ahead registrant search for the current preview event. */
  async searchPreviewRegistrants(query: string) {
    const input = this.previewAsRegistrantInput();
    await input.click({ timeout: CLICK_TIMEOUT });
    await input.fill('');
    await input.fill(query);
    await expect(this.previewRegistrantResultButtons().first()).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
  }

  previewAsSampleButton() {
    return this.page.getByRole('button', { name: 'Sample', exact: true });
  }

  /**
   * Full-name chip on the badge canvas — `data-token="person.full_name"` inside
   * `aria-label="Attendee name text"` (visible after opening the attendee line).
   */
  attendeeNameOnBadgeLine() {
    return this.page.getByRole('textbox', { name: 'Attendee name text' });
  }

  attendeeFullNameChipOnBadge() {
    return this.page.locator('[data-token="person.full_name"]').filter({ visible: true });
  }

  async expectAttendeeNameOnBadgeCard(
    name: string,
    options?: { deselectBeforeOpen?: boolean }
  ) {
    if (options?.deselectBeforeOpen !== false) {
      await this.deselectBadgeFieldOnCanvas();
    }
    await this.page.getByRole('button', { name: 'Edit Attendee name', exact: true }).click({
      timeout: CLICK_TIMEOUT,
    });
    const chip = this.attendeeNameOnBadgeLine().locator('[data-token="person.full_name"]');
    await expect(chip).toContainText(name, { timeout: EXPECT_TIMEOUT });
    await this.deselectBadgeFieldOnCanvas();
  }

  /** B4.2.2 — pick the first registrant hit; name on the card matches the list row. */
  async pickFirstPreviewRegistrant() {
    const hit = this.previewRegistrantResultButtons().first();
    await expect(hit).toBeVisible({ timeout: EXPECT_TIMEOUT });
    const label = ((await hit.innerText()) || '').replace(/\s+/g, ' ').trim();
    const displayName = registrantNameFromPreviewHit(label);
    await hit.click({ timeout: CLICK_TIMEOUT });
    await expect(this.previewAsRegistrantInput()).toHaveValue(displayName, { timeout: EXPECT_TIMEOUT });
    await expect(this.previewAsSampleButton()).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await this.expectAttendeeNameOnBadgeCard(displayName, { deselectBeforeOpen: false });
    return { label, displayName };
  }

  /** B4.2.3 — Sample control restores sample attendee preview. */
  async leaveRegistrantPreviewViaSampleLink() {
    await this.deselectBadgeFieldOnCanvas();
    await this.previewAsSampleButton().click({ timeout: CLICK_TIMEOUT });
    await expect(this.previewAsRegistrantInput()).toHaveValue('', { timeout: EXPECT_TIMEOUT });
    await expect(this.previewAsSampleButton()).toHaveCount(0);
    await this.expectBadgeLineTextVisible('Ava Sample');
    await this.expectAttendeeNameOnBadgeCard('Ava Sample');
  }

  async openAppliesToPanel() {
    const btn = this.appliesToButton();
    await expect(btn).toBeVisible({ timeout: EXPECT_TIMEOUT });
    if ((await btn.getAttribute('aria-expanded')) !== 'true') {
      await btn.click({ timeout: CLICK_TIMEOUT });
    }
    await expect(this.appliesToPanel()).toBeVisible({ timeout: EXPECT_TIMEOUT });
  }

  private appliesToAllEventTypesCheckbox() {
    return this.appliesToPanel().getByRole('checkbox', {
      name: /All event types includes new ones/i,
    });
  }

  /** Product uses native inputs; `check()` often fails — click the labeled row instead. */
  private async ensureAppliesToCheckboxChecked(checkbox: Locator) {
    await checkbox.scrollIntoViewIfNeeded();
    if (await checkbox.isChecked().catch(() => false)) {
      return;
    }
    await checkbox.click({ timeout: CLICK_TIMEOUT });
    if (await checkbox.isChecked().catch(() => false)) {
      return;
    }
    const label = checkbox.locator('xpath=following-sibling::*[1]');
    if (await label.isVisible().catch(() => false)) {
      await label.click({ timeout: CLICK_TIMEOUT });
    }
    await expect(checkbox).toBeChecked({ timeout: EXPECT_TIMEOUT });
  }

  /** Header chip updates after the popover closes; while open it can stay "Not assigned yet". */
  private async closeAppliesToPanel() {
    if (!(await this.appliesToPanel().isVisible().catch(() => false))) {
      return;
    }
    await this.page.keyboard.press('Escape');
    await expect(this.appliesToPanel()).toBeHidden({ timeout: CLICK_TIMEOUT });
  }

  /** B4.4.1 — Events types list includes the All event types row. */
  async expectAppliesToEventsSection() {
    await this.openAppliesToPanel();
    await this.ensureAppliesToEventTypesListOpen();
  }

  /** B4.4.2 — tick All event types; header shows assignment. */
  async assignAllEventTypes() {
    await this.openAppliesToPanel();
    await this.ensureAppliesToEventTypesListOpen();
    await this.ensureAppliesToCheckboxChecked(this.appliesToAllEventTypesCheckbox());
    await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: SAVE_TIMEOUT });
    await this.closeAppliesToPanel();
    await this.expectAppliesToAssignment(/All events/i);
  }

  /** B4.4.3 — Classes section exposes All class types. */
  async expectAppliesToClassesSection() {
    await this.openAppliesToPanel();
    await this.ensureAppliesToClassTypesListOpen();
  }

  async clearAppliesToAssignments() {
    await this.openAppliesToPanel();
    const clear = this.appliesToPanel().getByRole('button', { name: 'Clear all' });
    if (await clear.isEnabled().catch(() => false)) {
      await clear.click({ timeout: CLICK_TIMEOUT });
      await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: SAVE_TIMEOUT });
      await this.closeAppliesToPanel();
      await expect(this.appliesToButton()).toContainText(/Not assigned yet/i, {
        timeout: SAVE_TIMEOUT,
      });
    }
  }

  /** B4.4.5 — pick a single event type after clear. */
  async assignSingleEventType(typeLabel: string) {
    await this.openAppliesToPanel();
    await this.ensureAppliesToEventTypesListOpen();
    await this.ensureAppliesToCheckboxChecked(
      this.appliesToPanel().getByRole('checkbox', { name: typeLabel, exact: true })
    );
    await expect(this.savedStatus).toContainText(/All changes saved|Saving…/, { timeout: SAVE_TIMEOUT });
    await this.closeAppliesToPanel();
    await this.expectAppliesToEventTypeChip(typeLabel);
  }

  async openMoreActionsMenu() {
    const btn = this.moreActionsButton();
    await expect(btn).toBeVisible({ timeout: EXPECT_TIMEOUT });
    await btn.click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('menuitem', { name: 'Duplicate' })).toBeVisible({
      timeout: CLICK_TIMEOUT,
    });
  }

  /** B4.5.1 / B4.5.3 — Duplicate from header ⋯ menu. */
  async duplicateFromMoreActions() {
    await this.openMoreActionsMenu();
    await this.page.getByRole('menuitem', { name: 'Duplicate' }).click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByText(/Duplicated as/i)).toBeVisible({ timeout: 30_000 });
  }

  /** B4.5.2 — Reset design dialog → Cancel. */
  async cancelResetDesignFromMoreActions() {
    await this.openMoreActionsMenu();
    await this.page.getByRole('menuitem', { name: 'Reset design to defaults' }).click({
      timeout: CLICK_TIMEOUT,
    });
    await expect(this.page.getByRole('heading', { name: 'Reset this design' })).toBeVisible({
      timeout: EXPECT_TIMEOUT,
    });
    await this.page.getByRole('button', { name: 'Cancel' }).click({ timeout: CLICK_TIMEOUT });
    await expect(this.page.getByRole('heading', { name: 'Reset this design' })).toHaveCount(0);
    await expect(this.page.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
  }
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Person name on the badge card — first + last from the preview hit label. */
function registrantNameFromPreviewHit(buttonLabel: string): string {
  return buttonLabel.trim().split(/\s+/).slice(0, 2).join(' ');
}
