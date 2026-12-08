import fs from 'fs';
import path from 'path';

const COUNTER_FILE = path.join(process.cwd(), '.uat-badge-run-counter');

export function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Next unique rename for B2.1.2 — `uat badge1`, `uat badge2`, … (persisted counter per machine). */
export function allocateUatBadgeRenameName(): { renameName: string; runNumber: number } {
  const forced = process.env.BADGES_UAT_RENAME_SUFFIX?.trim();
  if (forced) {
    const runNumber = Number.parseInt(forced, 10) || 1;
    return { renameName: `uat badge${runNumber}`, runNumber };
  }

  let runNumber = 1;
  if (fs.existsSync(COUNTER_FILE)) {
    const parsed = Number.parseInt(fs.readFileSync(COUNTER_FILE, 'utf8').trim(), 10);
    if (!Number.isNaN(parsed) && parsed >= 1) {
      runNumber = parsed + 1;
    }
  }
  fs.writeFileSync(COUNTER_FILE, String(runNumber), 'utf8');
  return { renameName: `uat badge${runNumber}`, runNumber };
}

/** Latest B2.1 rename on this machine (`.uat-badge-run-counter`), without incrementing. */
export function latestUatBadgeRenameFromCounter(): string | undefined {
  const forced = process.env.BADGES_UAT_RENAME_SUFFIX?.trim();
  if (forced) {
    const runNumber = Number.parseInt(forced, 10) || 1;
    return `uat badge${runNumber}`;
  }
  if (!fs.existsSync(COUNTER_FILE)) {
    return undefined;
  }
  const parsed = Number.parseInt(fs.readFileSync(COUNTER_FILE, 'utf8').trim(), 10);
  if (Number.isNaN(parsed) || parsed < 1) {
    return undefined;
  }
  return `uat badge${parsed}`;
}
