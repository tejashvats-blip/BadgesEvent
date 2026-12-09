# Badges UAT — Playwright

## Setup

```powershell
cd Uatbadges
npm install
npx playwright install chromium
```

**Env files (committed for pipeline / shared runs):**

| File | Use |
|------|-----|
| `.env.badges.dev` | Dev / Preview 1 — default `npm run test:b1` |
| `.env.badges.automation` | QA — `npm run test:qa:b1` (`BADGES_ENV=automation`) |

Edit credentials and URLs in those files locally as needed. Legacy names `.env` / `.env.qa` stay gitignored and are only a fallback if the badges env files are missing.

## Run B1 tests

All of **B1.1–B1.3** live in one test: `tests/b1-badge-templates-list.spec.ts` (single test, many `test.step`s).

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

Set **`BADGES_TEST_EVENT_NAME`** in the env file for B4 / B6 (full event title). B5 uses decouple defaults in code. Optional: `BADGES_TEST_EVENT_SEARCH`, `BADGES_UAT_TEMPLATE_NAME` for isolated B2 runs.

## CI / pipeline

Check out the repo (env files are **in git**, not gitignored). No extra secret injection required unless you override.

```yaml
# Preview 1 — example Azure DevOps / generic step
- script: |
    npm ci
    npx playwright install chromium --with-deps
    npm run test:b1
  displayName: Badges UAT (P1)
  workingDirectory: Uatbadges

# QA automation host
- script: npm run test:qa:b1
  displayName: Badges UAT (QA)
  workingDirectory: Uatbadges
```

Override file path: `BADGES_ENV_FILE=/path/to/custom.env`. Override target: `BADGES_ENV=dev` | `automation` | `qa` (`p1` / `preview1` still map to dev).

Resolution logic: `badgesEnvFile.ts` (loaded from `playwright.config.ts`).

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
