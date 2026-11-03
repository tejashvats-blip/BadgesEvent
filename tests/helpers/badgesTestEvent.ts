/**
 * Workspace test event — single source: `.env` → `BADGES_TEST_EVENT_NAME`.
 *
 * Used whenever a test needs a real event (B2.5.7 registrants PDF, B4 preview, B5 generate badges).
 * Optional `BADGES_TEST_EVENT_SEARCH` shortens the events-list query only; row/title assertions
 * still prefer the full `BADGES_TEST_EVENT_NAME`.
 */
export function badgesTestEventName(): string {
  return process.env.BADGES_TEST_EVENT_NAME?.trim() ?? '';
}

/** Events list search box — defaults to full event name from env. */
export function badgesTestEventSearch(): string {
  const explicit = process.env.BADGES_TEST_EVENT_SEARCH?.trim();
  if (explicit) return explicit;
  return badgesTestEventName();
}

/** Row filter on events / registrants — full event title when set in env. */
export function badgesTestEventRowMatch(): string {
  return badgesTestEventName() || badgesTestEventSearch();
}

/** B4.2 — Preview as… search (3+ letters; registrant on BADGES_TEST_EVENT). */
export function badgesPreviewRegistrantSearch(): string {
  const explicit = process.env.BADGES_PREVIEW_REGISTRANT_SEARCH?.trim();
  if (explicit && explicit.length >= 3) return explicit;
  return 'son';
}

export function badgesWorkspaceCode(): string {
  return process.env.BADGES_WORKSPACE?.trim() || 'vsba';
}
