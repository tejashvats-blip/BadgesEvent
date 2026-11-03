import fs from 'fs';
import path from 'path';
import type { Download } from '@playwright/test';

/** Save Generate badges PDF under test-results (not browser default Downloads). */
export async function saveBadgePdfToTestResults(
  download: Download,
  fileName = 'uat-registrants-badges.pdf'
) {
  const dir = path.join(process.cwd(), 'test-results', 'badges-pdf');
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, fileName);
  await download.saveAs(filePath);
  return filePath;
}
