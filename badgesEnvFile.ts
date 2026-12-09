import dotenv from 'dotenv';
import fs from 'fs';

/**
 * Committed env files for local + pipeline runs (not gitignored).
 * Dev / Preview 1: `automation.engagifii-preview1.com`
 */
export const BADGES_ENV_FILE_DEV = '.env.badges.dev';

/** QA automation: `automation.engagifii-qa.com` */
export const BADGES_ENV_FILE_AUTOMATION = '.env.badges.automation';

/** Pick env file: `BADGES_ENV_FILE`, or `BADGES_ENV=automation|qa` vs default dev. */
export function resolveBadgesEnvFilePath(): string {
  const explicit = process.env.BADGES_ENV_FILE?.trim();
  if (explicit) return explicit;

  const mode = process.env.BADGES_ENV?.trim().toLowerCase();
  if (mode === 'qa' || mode === 'automation') return BADGES_ENV_FILE_AUTOMATION;
  if (mode === 'dev' || mode === 'p1' || mode === 'preview1') return BADGES_ENV_FILE_DEV;

  return BADGES_ENV_FILE_DEV;
}

/** Load dotenv from the resolved badges env file (legacy `.env` / `.env.qa` fallback). */
export function loadBadgesEnvFile(): void {
  const primary = resolveBadgesEnvFilePath();
  const legacy =
    primary === BADGES_ENV_FILE_DEV
      ? '.env'
      : primary === BADGES_ENV_FILE_AUTOMATION
        ? '.env.qa'
        : null;

  if (fs.existsSync(primary)) {
    dotenv.config({ path: primary });
    return;
  }
  if (primary === BADGES_ENV_FILE_DEV && fs.existsSync('.env.badges.p1')) {
    dotenv.config({ path: '.env.badges.p1' });
    return;
  }
  if (legacy && fs.existsSync(legacy)) {
    dotenv.config({ path: legacy });
    return;
  }
  dotenv.config();
}