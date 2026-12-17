import dotenv from 'dotenv';
import fs from 'fs';

export const BADGES_ENV_FILE_DEV = '.env.badges.dev';
export const BADGES_ENV_FILE_AUTOMATION = '.env.badges.automation';
export const BADGES_ENV_FILE_PROD = '.env.badges.prod';

export function resolveBadgesEnvFilePath() {
  const explicit = process.env.BADGES_ENV_FILE?.trim();
  if (explicit) return explicit;
  const mode = process.env.BADGES_ENV?.trim().toLowerCase();
  if (mode === 'prod' || mode === 'production') return BADGES_ENV_FILE_PROD;
  if (mode === 'qa' || mode === 'automation') return BADGES_ENV_FILE_AUTOMATION;
  if (mode === 'dev' || mode === 'p1' || mode === 'preview1') return BADGES_ENV_FILE_DEV;
  return BADGES_ENV_FILE_DEV;
}

export function loadBadgesEnvFile() {
  const primary = resolveBadgesEnvFilePath();
  if (!fs.existsSync(primary)) {
    throw new Error(`Missing env file "${primary}" (BADGES_ENV / BADGES_ENV_FILE)`);
  }
  const loaded = dotenv.config({ path: primary });
  if (loaded.error) throw loaded.error;
  return primary;
}