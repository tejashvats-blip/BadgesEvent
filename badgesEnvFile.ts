import dotenv from 'dotenv';
import fs from 'fs';

/**
 * Committed env files for local + pipeline runs (not gitignored).
 * Dev / Preview 1: `automation.engagifii-preview1.com`
 */
export const BADGES_ENV_FILE_DEV = '.env.badges.dev';

/** QA automation: `automation.engagifii-qa.com` */
export const BADGES_ENV_FILE_AUTOMATION = '.env.badges.automation';

/** Production — edit `.env.badges.prod` (starts as copy of automation). */
export const BADGES_ENV_FILE_PROD = '.env.badges.prod';

/** Pick env file: `BADGES_ENV_FILE`, or `BADGES_ENV=automation|qa|prod` vs default dev. */
export function resolveBadgesEnvFilePath(): string {
  const explicit = process.env.BADGES_ENV_FILE?.trim();
  if (explicit) return explicit;

  const mode = process.env.BADGES_ENV?.trim().toLowerCase();
  if (mode === 'prod' || mode === 'production') return BADGES_ENV_FILE_PROD;
  if (mode === 'qa' || mode === 'automation') return BADGES_ENV_FILE_AUTOMATION;
  if (mode === 'dev' || mode === 'p1' || mode === 'preview1') return BADGES_ENV_FILE_DEV;

  return BADGES_ENV_FILE_DEV;
}

/**
 * Load committed env file only (local + Azure pipeline).
 * Set `BADGES_ENV=dev|automation|prod` or `BADGES_ENV_FILE`.
 */
export function loadBadgesEnvFile(): void {
  const primary = resolveBadgesEnvFilePath();
  if (!fs.existsSync(primary)) {
    throw new Error(
      `Missing env file "${primary}". Commit .env.badges.dev | .env.badges.automation | .env.badges.prod in repo root, or set BADGES_ENV / BADGES_ENV_FILE.`
    );
  }
  const loaded = dotenv.config({ path: primary });
  if (loaded.error) {
    throw loaded.error;
  }
}