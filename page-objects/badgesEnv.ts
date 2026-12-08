import { isPreview1Shell } from './badgesAppHost';

/** B1.1 — row for list/actions checks (Preview 1: e.g. `Uat badges`). */
export function badgesSeedTemplateName(): string {
  const explicit = process.env.BADGES_SEED_TEMPLATE_NAME?.trim();
  if (explicit) return explicit;
  if (isPreview1Shell()) return 'uat badges';
  return 'UAT Badge';
}

/** B1.3.5 / Applies-to filter — workspace default row (`Default badge` on Preview 1). */
export function badgesWorkspaceDefaultTemplateName(): string {
  const explicit = process.env.BADGES_WORKSPACE_DEFAULT_TEMPLATE_NAME?.trim();
  if (explicit) return explicit;
  if (isPreview1Shell()) return 'Default badge';
  return 'UAT Badge';
}
