# Badges UAT — Playwright

## Setup

```powershell
cd Uatbadges
copy .env.example .env
# set BADGES_USERNAME and BADGES_PASSWORD
npm install
npx playwright install chromium
```

## Run B1 tests

All of **B1.1–B1.3** live in one test: `tests/b1-badge-templates-list.spec.ts` (single test, many `test.step`s).

Create `.env` from `.env.example`:

```env
BADGES_USERNAME=admin@crescerance.com
BADGES_PASSWORD=your-password
```

**Headless**

```powershell
cd Uatbadges
npm run test:b1
```

**UI mode**

```powershell
npm run test:b1:ui
```

**Debug (Inspector, step through)**

```powershell
npx playwright test tests/b1-badge-templates-list.spec.ts --debug
```

**Headed (watch browser, one worker)**

```powershell
npx playwright test tests/b1-badge-templates-list.spec.ts --headed --workers=1
```

Use viewport **1440×900**. Below ~900px width the list switches to cards and sort/search/columns are hidden.

### Recordings (every run, pass or fail)

`playwright.config.ts` sets `video: 'on'`, `trace: 'on'`, and `screenshot: 'on'`.

After a run, open:

- **Video:** `test-results/<folder-for-test>/video.webm`
- **Trace:** `npx playwright show-trace test-results/.../trace.zip`

**B2** (design) is in the same spec after B1.3.5 — all board steps **B2.1.1–B2.5.8**, no steps skipped.

### Plan B (primary): MCP browser + you act, Agent writes locators

See `docs/plan-b-mcp-recording.md`. After each step, message **`done B2.x.y`** so snapshots can update the test.

Put **`test-assets/uat-logo.png`** and **`test-assets/uat-background.jpg`** before running B2.3/B2.5 in Playwright.

```powershell
npx playwright test tests/b1-badge-templates-list.spec.ts --headed --workers=1
```

Set **`BADGES_TEST_EVENT_NAME`** in `.env` for B2.5.7 / B4 / B5 (full event title). Optional: `BADGES_TEST_EVENT_SEARCH` (shorter list query), `BADGES_UAT_TEMPLATE_NAME` for isolated B2 runs.

Add **B3+** as more `test.step(...)` blocks after B2.5.

## Codegen (optional)

```powershell
npm run codegen
```

If nothing is logged:

1. Confirm the **Record** button in the Inspector is on (red).
2. Click **Stop** before closing the Inspector (closing the window drops the recording).
3. Use `--viewport-size=1440,900` (already set in `scripts/codegen.mjs`).
4. Save to `codegen/badges.raw.ts` and confirm the file updates after Stop.

Manual exploration with the Cursor browser + `tests/b1-*.spec.ts` is the preferred path for UI assertions.
