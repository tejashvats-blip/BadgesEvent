import fs from 'fs';
import path from 'path';
import type { Download, TestInfo } from '@playwright/test';

/** Playwright report downloads use the attach `name` as the saved filename — include `.pdf`. */
export function ensurePdfFileName(fileName: string): string {
  const trimmed = fileName.trim();
  if (!trimmed) {
    return 'uat-registrants-badges.pdf';
  }
  return /\.pdf$/i.test(trimmed) ? trimmed : `${trimmed}.pdf`;
}

/** Save Generate badges PDF under test-results (not browser default Downloads). */
export async function saveBadgePdfToTestResults(
  download: Download,
  fileName = 'uat-registrants-badges.pdf'
) {
  const dir = path.join(process.cwd(), 'test-results', 'badges-pdf');
  fs.mkdirSync(dir, { recursive: true });
  const safeName = ensurePdfFileName(fileName);
  const filePath = path.join(dir, safeName);
  await download.saveAs(filePath);
  return filePath;
}

/** Attach PDF to the HTML report with a `.pdf` name so report download opens in a viewer. */
export async function attachBadgePdfToReport(
  testInfo: TestInfo | undefined,
  filePath: string,
  attachName?: string
) {
  if (!testInfo) {
    return;
  }
  const name = ensurePdfFileName(attachName ?? path.basename(filePath));
  await testInfo.attach(name, {
    path: filePath,
    contentType: 'application/pdf',
  });
}
