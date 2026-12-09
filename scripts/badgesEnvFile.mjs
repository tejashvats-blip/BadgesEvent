import dotenv from 'dotenv';
import fs from 'fs';

export const BADGES_ENV_FILE_DEV = '.env.badges.dev';
export const BADGES_ENV_FILE_AUTOMATION = '.env.badges.automation';

export function resolveBadgesEnvFilePath() {
  const explicit = process.env.BADGES_ENV_FILE?.trim();
  if (explicit) return explicit;
  const mode = process.env.BADGES_ENV?.trim().toLowerCase();
  if (mode === 'qa' || mode === 'automation') return BADGES_ENV_FILE_AUTOMATION;
  if (mode === 'dev' || mode === 'p1' || mode === 'preview1') return BADGES_ENV_FILE_DEV;
  return BADGES_ENV_FILE_DEV;
}

export function loadBadgesEnvFile() {
  const primary = resolveBadgesEnvFilePath();
  const legacy =
    primary === BADGES_ENV_FILE_DEV
      ? '.env'
      : primary === BADGES_ENV_FILE_AUTOMATION
        ? '.env.qa'
        : null;

  if (fs.existsSync(primary)) {
    dotenv.config({ path: primary });
    return primary;
  }
  if (primary === BADGES_ENV_FILE_DEV && fs.existsSync('.env.badges.p1')) {
    dotenv.config({ path: '.env.badges.p1' });
    return '.env.badges.p1';
  }
  if (legacy && fs.existsSync(legacy)) {
    dotenv.config({ path: legacy });
    return legacy;
  }
  dotenv.config();
  return null;
}