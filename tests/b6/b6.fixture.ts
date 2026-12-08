/**
 * B6 — no auto admin → badges iframe (that path hangs before non-admin sign-in).
 */
import { test as badgesTest, expect } from '../fixtures/badges.fixture';

export const test = badgesTest.extend({
  _uiLogin: [
    async ({ page }, use) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await use();
    },
    { auto: true },
  ],
});

export { expect };
