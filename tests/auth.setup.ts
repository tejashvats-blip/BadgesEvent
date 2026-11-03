/**
 * Unused: auth is done via UI on every test (see tests/fixtures/badges.fixture.ts).
 * Kept for reference if you later want storageState in CI.
 */
import { test as setup } from '@playwright/test';

setup.skip(true, 'UI login runs in badges.fixture auto fixture');

setup('authenticate (disabled)', async () => {});
