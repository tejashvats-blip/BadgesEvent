/**
 * B6 — user without Events › Generate Event Badges (single-org VSBA; no workspace picker).
 */
export const B6_DEFAULT_NONADMIN_USERNAME = 'industry.events@yopmail.com';

export function badgesNonAdminUsername(): string {
  return (
    process.env.BADGES_NONADMIN_USERNAME?.trim() ||
    process.env.BADGES_RESTRICTED_USERNAME?.trim() ||
    B6_DEFAULT_NONADMIN_USERNAME
  );
}

/** Defaults to admin password when non-admin password is not set separately. */
export function badgesNonAdminPassword(): string {
  return (
    process.env.BADGES_NONADMIN_PASSWORD?.trim() ||
    process.env.BADGES_RESTRICTED_PASSWORD?.trim() ||
    process.env.BADGES_PASSWORD?.trim() ||
    ''
  );
}

export function badgesNonAdminConfigured(): boolean {
  return Boolean(badgesNonAdminUsername() && badgesNonAdminPassword());
}
