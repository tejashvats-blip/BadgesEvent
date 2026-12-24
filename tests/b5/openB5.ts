/**
 * TEMP isolated B5 — template name for Generate badges modal.
 * Main serial (`b1-badge-templates-list.spec.ts`) passes `uatBadgeRename` from B2.1 instead.
 */
export const B5_ISOLATED_TEMPLATE_NAME = 'uat badge115';

export function resolveB5TemplateName(): string {
  return (
    process.env.BADGES_B5_TEMPLATE_NAME?.trim() ||
    process.env.BADGES_B4_TEMPLATE_NAME?.trim() ||
    process.env.BADGES_B2_TEMPLATE_NAME?.trim() ||
    process.env.BADGES_UAT_TEMPLATE_NAME?.trim() ||
    B5_ISOLATED_TEMPLATE_NAME
  );
}
