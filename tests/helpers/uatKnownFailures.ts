import type { TestInfo } from '@playwright/test';

export const KNOWN_UAT_FAILURES = {
  'B2.1.2': {
    board: 'Press Enter after typing the template name to save',
    actual:
      'Name saves when focus leaves the field (click outside) or when using Badge templates back, without pressing Enter',
    status: 'fail' as const,
  },
  'B2.1.3': {
    board:
      'If Enter was not pressed, the template keeps its original name (e.g. New badge template 18) after returning to the list',
    actual:
      'List shows the typed name (e.g. Uat badge1 / Uat badge1s) even when Enter was not pressed; original row disappears',
    status: 'fail' as const,
  },
} as const;

export type KnownUatFailureId = keyof typeof KNOWN_UAT_FAILURES;

export function annotateKnownFailure(testInfo: TestInfo, id: KnownUatFailureId) {
  const item = KNOWN_UAT_FAILURES[id];
  testInfo.annotations.push({
    type: 'fail',
    description: `${id} [${item.status}] BOARD: ${item.board} | ACTUAL: ${item.actual}`,
  });
}
