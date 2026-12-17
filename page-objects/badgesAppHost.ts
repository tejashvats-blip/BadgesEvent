import type { Frame, FrameLocator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

/** Page or iframe — badge SPA locators (list, designer, in-frame modals on Event Upgrades). */
export type BadgesInteractiveRoot = Page | FrameLocator;

export const PREVIEW1_BADGES_IFRAME = 'iframe[title="Badges"]';
export const PREVIEW1_GENERATE_IFRAME = 'iframe[title="Generate badges"]';
export const PREVIEW1_BADGES_SHELL_PATH = '/pages/events/badges';
export const PREVIEW1_HOME_PATH = '/pages/home';
export const PREVIEW1_EVENTS_LIST_PATH = '/pages/events/list';
export const PREVIEW1_UNAUTHORIZE_PATH = '/pages/unauthorize';

/** Preview 1 embed + SPA inside iframe (slow env / cold start). Override: BADGES_IFRAME_READY_MS */
export const BADGES_IFRAME_READY_TIMEOUT = (() => {
  const fromEnv = Number(process.env.BADGES_IFRAME_READY_MS);
  return Number.isFinite(fromEnv) && fromEnv > 0 ? fromEnv : 240_000;
})();

export function badgesBaseUrl(): string {
  return (
    process.env.PLAYWRIGHT_BASE_URL?.trim() ||
    process.env.BADGES_BASE_URL?.trim() ||
    'https://automation.engagifii-preview1.com'
  );
}

/**
 * Preview 1–style automation shells after OIDC (prod / preview1 / QA / support / hotfix).
 * Host examples: `automation.engagifii.com`, `automation.engagifii-qa.com`, `automation.engagifii-preview1.com`
 */
export const PREVIEW1_AUTOMATION_HOST_RE =
  /automation\.engagifii(?:-(?:preview1|qa|support|hotfix))?\.com/i;

export function isPreview1AutomationAppUrl(url: string): boolean {
  try {
    return PREVIEW1_AUTOMATION_HOST_RE.test(new URL(url).hostname);
  } catch {
    return PREVIEW1_AUTOMATION_HOST_RE.test(url);
  }
}

export function isPreview1Shell(): boolean {
  const mode = process.env.BADGES_DEPLOYMENT?.trim().toLowerCase();
  if (mode === 'preview1' || mode === 'preview1-shell') return true;
  if (mode === 'event-upgrades' || mode === 'standalone') return false;
  return /preview1|automation\.engagifii/i.test(badgesBaseUrl());
}

async function dismissPreview1ShellOverlayCloseButtons(
  page: Page,
  waitForAppearMs: number
): Promise<void> {
  const closeButtons = [
    page.getByRole('button', { name: 'Close announcement' }),
    page.getByRole('button', { name: /Close what'?s new/i }),
    page.locator('button.sd-wn__close'),
  ];
  const popupHosts = page.locator('sd-new-release-popup, sd-release-announcement');

  const deadline = Date.now() + waitForAppearMs;
  let seenPopup = false;

  while (Date.now() < deadline) {
    let clicked = false;
    for (const locator of closeButtons) {
      const close = locator.first();
      if (!(await close.isVisible().catch(() => false))) continue;
      seenPopup = true;
      await close.click({ timeout: 10_000 });
      await close.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
      clicked = true;
      break;
    }
    if (clicked) continue;

    if (await popupHosts.first().isVisible().catch(() => false)) {
      seenPopup = true;
      await page.waitForTimeout(400);
      continue;
    }

    if (!seenPopup && waitForAppearMs <= 5_000) return;
    if (seenPopup && !clicked) return;
    await page.waitForTimeout(400);
  }
}

/**
 * Lightweight overlay dismiss (nav / badges) — announcement or what's-new if already visible.
 * Safe to call often — no-op when absent; never throws.
 */
export async function dismissPreview1AnnouncementIfPresent(page: Page): Promise<void> {
  if (!isPreview1Shell()) return;
  try {
    await dismissPreview1ShellOverlayCloseButtons(page, 4_000);
  } catch {
    /* optional — first login only */
  }
}

/**
 * After Preview 1 / QA login when the home shell has loaded — closes announcement and
 * **New in Engagifii** (`sd-wn__close` / Close what's new) if they appear late.
 */
export async function dismissPreview1PostLoginOverlays(page: Page): Promise<void> {
  if (!isPreview1Shell()) return;
  try {
    await page.waitForLoadState('load', { timeout: 60_000 }).catch(() => {});
    await dismissPreview1ShellOverlayCloseButtons(page, 30_000);
  } catch {
    /* optional */
  }
}

/**
 * First visit to Badges SPA in Preview 1 iframe may show a product tour overlay.
 * Must run after `iframe[title="Badges"]` is attached. Safe no-op when absent.
 */
type DismissBadgesTourOptions = {
  /** How long to wait for **Skip tour** to mount (designer tour is often late). */
  waitForAppearMs?: number;
};

/** Designer/list tour — poll for **Skip tour**; safe no-op when absent. */
export async function dismissBadgesIframeSkipTourIfPresent(
  page: Page,
  options?: DismissBadgesTourOptions
): Promise<void> {
  if (!isPreview1Shell()) return;
  const waitForAppearMs = options?.waitForAppearMs ?? 20_000;
  try {
    const root = badgesInteractiveRoot(page);
    const skip = root
      .getByRole('link', { name: /Skip tour/i })
      .or(root.getByRole('button', { name: /Skip tour/i }))
      .or(root.getByText('Skip tour', { exact: true }));
    const tourStep = root.getByText(/Give your badge a name|Welcome to Badges/i);

    let foundSkip = false;
    const deadline = Date.now() + waitForAppearMs;
    while (Date.now() < deadline) {
      if (await skip.first().isVisible().catch(() => false)) {
        foundSkip = true;
        break;
      }
      if (await tourStep.first().isVisible().catch(() => false)) {
        await page.waitForTimeout(400);
        if (await skip.first().isVisible().catch(() => false)) {
          foundSkip = true;
          break;
        }
      }
      await page.waitForTimeout(400);
    }
    if (!foundSkip) {
      return;
    }
    await skip.first().click({ timeout: 10_000 });
    await skip
      .first()
      .waitFor({ state: 'hidden', timeout: 15_000 })
      .catch(() => {});
    await tourStep
      .first()
      .waitFor({ state: 'hidden', timeout: 15_000 })
      .catch(() => {});
  } catch {
    /* optional — first visit or designer walkthrough */
  }
}

export function badgesInteractiveRoot(page: Page): BadgesInteractiveRoot {
  if (!isPreview1Shell()) return page;
  return page.frameLocator(PREVIEW1_BADGES_IFRAME);
}

export function generateBadgesModalRoot(page: Page): BadgesInteractiveRoot {
  if (!isPreview1Shell()) return page;
  return page.frameLocator(PREVIEW1_GENERATE_IFRAME);
}

/** Real Frame for `evaluate` (Playwright 1.58+ `locator.contentFrame()` is a FrameLocator, not Frame). */
async function badgesContentFrame(page: Page): Promise<Frame | null> {
  const iframe = page.locator(PREVIEW1_BADGES_IFRAME);
  await iframe.waitFor({ state: 'attached', timeout: BADGES_IFRAME_READY_TIMEOUT });
  const handle = await iframe.elementHandle();
  return handle?.contentFrame() ?? null;
}

export async function evaluateInBadgesApp<TArg, TResult>(
  page: Page,
  fn: (arg: TArg) => TResult,
  arg: TArg
): Promise<TResult> {
  if (!isPreview1Shell()) {
    return page.evaluate(fn, arg);
  }
  const frame = await badgesContentFrame(page);
  if (!frame) {
    throw new Error('Badges iframe not attached');
  }
  return frame.evaluate(fn, arg);
}

async function badgesAppLocationHref(page: Page): Promise<string> {
  return evaluateInBadgesApp(page, () => `${location.pathname}${location.search}`, null);
}

export async function expectBadgesAppUrl(page: Page, pattern: RegExp, options?: { not?: boolean }) {
  if (!isPreview1Shell()) {
    if (options?.not) {
      await expect(page).not.toHaveURL(pattern);
    } else {
      await expect(page).toHaveURL(pattern);
    }
    return;
  }
  const appHref = await badgesAppLocationHref(page);
  if (options?.not) {
    expect(appHref).not.toMatch(pattern);
  } else {
    expect(appHref).toMatch(pattern);
  }
}

export async function reloadBadgesApp(page: Page) {
  if (!isPreview1Shell()) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    return;
  }
  const frame = await badgesContentFrame(page);
  if (frame) {
    await frame.evaluate(() => location.reload());
  } else {
    await page.reload({ waitUntil: 'domcontentloaded' });
  }
  await ensureBadgesIframeReady(page);
}

export async function navigateBadgesAppPath(page: Page, pathname: string, search = '') {
  if (!isPreview1Shell()) {
    await page.goto(`${pathname}${search}`, { waitUntil: 'domcontentloaded' });
    return;
  }
  const frame = await badgesContentFrame(page);
  if (frame) {
    await frame.evaluate(
      ({ path, query }) => {
        const url = new URL(path + query, window.location.origin);
        window.history.pushState({}, '', url.pathname + url.search);
        window.dispatchEvent(new PopStateEvent('popstate'));
      },
      { path: pathname, query: search }
    );
  }
  await page.waitForTimeout(500);
}

/** Drop `?event=` inside the badges SPA only (Preview 1 iframe). Never use shell `/pages/events/badges` here. */
export async function clearBadgesAppEventQueryParam(page: Page) {
  if (!isPreview1Shell()) {
    const url = new URL(page.url());
    if (!url.searchParams.has('event')) return;
    url.searchParams.delete('event');
    await page.goto(`${url.pathname}${url.search}`, { waitUntil: 'domcontentloaded' });
    return;
  }
  await evaluateInBadgesApp(
    page,
    () => {
      const url = new URL(window.location.href);
      if (!url.searchParams.has('event')) return;
      url.searchParams.delete('event');
      window.history.pushState({}, '', url.pathname + url.search);
      window.dispatchEvent(new PopStateEvent('popstate'));
    },
    null
  );
  await page.waitForTimeout(500);
}

export async function ensureBadgesIframeReady(page: Page) {
  await dismissPreview1AnnouncementIfPresent(page);
  await page.locator(PREVIEW1_BADGES_IFRAME).waitFor({
    state: 'attached',
    timeout: BADGES_IFRAME_READY_TIMEOUT,
  });
  await dismissBadgesIframeSkipTourIfPresent(page, { waitForAppearMs: 5_000 });
  const root = badgesInteractiveRoot(page);
  const list = root.getByRole('heading', { name: 'Badge templates', level: 1 });
  const designer = root.getByText('Badge style', { exact: true });
  await list.or(designer).first().waitFor({ state: 'visible', timeout: BADGES_IFRAME_READY_TIMEOUT });
}

/** Generate-badges iframe walkthrough — **Skip tour** / **Skip for now** (blocks template radios). */
export async function dismissGenerateBadgesTourIfPresent(
  page: Page,
  options?: { waitForAppearMs?: number }
): Promise<void> {
  if (!isPreview1Shell()) return;
  const modal = generateBadgesModalRoot(page);
  const skip = modal
    .getByRole('link', { name: /Skip tour/i })
    .or(modal.getByRole('button', { name: /Skip tour/i }))
    .or(modal.getByText('Skip tour', { exact: true }))
    .or(modal.getByRole('button', { name: /Skip for now/i }))
    .or(modal.getByRole('link', { name: /Skip for now/i }))
    .or(modal.getByText('Skip for now', { exact: true }));
  const tourStep = modal.getByText(/Select your badge|\d+\s+of\s+\d+/i);

  const waitForAppearMs = options?.waitForAppearMs ?? 20_000;
  const deadline = Date.now() + waitForAppearMs;
  while (Date.now() < deadline) {
    if (await skip.first().isVisible().catch(() => false)) {
      await skip.first().click({ timeout: 10_000 });
      await skip
        .first()
        .waitFor({ state: 'hidden', timeout: 10_000 })
        .catch(() => {});
      await tourStep
        .first()
        .waitFor({ state: 'hidden', timeout: 10_000 })
        .catch(() => {});
      return;
    }
    if (await tourStep.first().isVisible().catch(() => false)) {
      await page.waitForTimeout(300);
      continue;
    }
    const heading = modal.getByRole('heading', { name: 'Generate badges' });
    const readyBtn = modal.locator('header').getByRole('button', { name: /Generate \d+ badge/i });
    if (
      (await heading.isVisible().catch(() => false)) &&
      (await readyBtn.isVisible().catch(() => false)) &&
      !(await tourStep.first().isVisible().catch(() => false))
    ) {
      return;
    }
    await page.waitForTimeout(300);
  }
}

/** @deprecated Use {@link dismissGenerateBadgesTourIfPresent} — kept for call sites. */
export async function dismissGenerateBadgesSkipForNowIfPresent(page: Page): Promise<void> {
  await dismissGenerateBadgesTourIfPresent(page);
}

export async function ensureGenerateBadgesIframeReady(page: Page) {
  await page.locator(PREVIEW1_GENERATE_IFRAME).waitFor({ state: 'attached', timeout: 60_000 });
  const modal = generateBadgesModalRoot(page);
  await dismissGenerateBadgesTourIfPresent(page);
  await modal.getByRole('heading', { name: 'Generate badges' }).waitFor({ state: 'visible', timeout: 30_000 });
  const generateBtn = modal.locator('header').getByRole('button', { name: /Generate \d+ badge/i });
  const pickTemplate = modal
    .getByText(/Pick the template and the sheet options/i)
    .or(modal.getByText(/Select a badge design/i))
    .or(modal.getByText('Preview'));
  await generateBtn.or(pickTemplate).first().waitFor({ state: 'visible', timeout: 30_000 });
}

/** Open badge templates list (standalone `/badges` or Preview 1 shell + iframe). */
export async function navigateToBadgesList(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  if (isPreview1Shell()) {
    await dismissPreview1AnnouncementIfPresent(page);
    await page.goto(PREVIEW1_BADGES_SHELL_PATH, {
      waitUntil: 'domcontentloaded',
      timeout: BADGES_IFRAME_READY_TIMEOUT,
    });
    await page.waitForLoadState('load', { timeout: BADGES_IFRAME_READY_TIMEOUT }).catch(() => {});
    await ensureBadgesIframeReady(page);
    return;
  }
  await page.goto('/badges', { waitUntil: 'domcontentloaded' });
}

export async function openBadgesViaShellSidebar(page: Page) {
  await dismissPreview1AnnouncementIfPresent(page);
  await page.locator('a').filter({ hasText: 'event' }).first().click();
  await page.getByRole('link', { name: 'Badges' }).click();
  await ensureBadgesIframeReady(page);
}

export async function expandEventsShellMenu(page: Page) {
  const link = page.locator('a').filter({ hasText: /^event$/i }).first();
  if (await link.isVisible().catch(() => false)) {
    await link.click();
    return;
  }
  const item = page.getByRole('listitem').filter({ hasText: /^event\s*$/i }).first();
  if (await item.isVisible().catch(() => false)) {
    await item.click();
  }
}
