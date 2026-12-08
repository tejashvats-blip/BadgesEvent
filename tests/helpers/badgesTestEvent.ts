import {
  badgesSeedTemplateName,
  badgesWorkspaceDefaultTemplateName,
} from '../../page-objects/badgesEnv';
import { isPreview1Shell } from '../../page-objects/badgesAppHost';

export { badgesSeedTemplateName, badgesWorkspaceDefaultTemplateName };

/** Preview 1 automation workspace — event with registrants for B4 / B6 (not B5). */
export const PREVIEW1_DEFAULT_TEST_EVENT_NAME = 'Event_20260507-100158';

/** B5 only — decouple event with working Generate badges export (Preview 1 / QA). */
export const B5_DEFAULT_TEST_EVENT_NAME = 'Test event decouple 20261030072513';
export const B5_DEFAULT_TEST_EVENT_ID = '683d3dbe-9b99-43b6-c4a7-08df364f8c6f';

/**
 * Workspace test event — `.env` → `BADGES_TEST_EVENT_NAME`, or Preview 1 default when unset.
 *
 * Used whenever a test needs a real event (B4 preview, B6 admin registrants). B5 uses {@link badgesB5TestEventName}.
 * Optional `BADGES_TEST_EVENT_SEARCH` shortens the events-list query only; row/title assertions
 * still prefer the full `BADGES_TEST_EVENT_NAME`.
 */
export function badgesTestEventName(): string {
  const explicit = process.env.BADGES_TEST_EVENT_NAME?.trim();
  if (explicit) return explicit;
  if (isPreview1Shell()) return PREVIEW1_DEFAULT_TEST_EVENT_NAME;
  return '';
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

/** B5 — isolated event (override with BADGES_B5_TEST_EVENT_*; does not use BADGES_TEST_EVENT_NAME). */
export function badgesB5TestEventName(): string {
  const explicit = process.env.BADGES_B5_TEST_EVENT_NAME?.trim();
  if (explicit) return explicit;
  if (isPreview1Shell()) return B5_DEFAULT_TEST_EVENT_NAME;
  return '';
}

export function badgesB5TestEventId(): string {
  return process.env.BADGES_B5_TEST_EVENT_ID?.trim() || B5_DEFAULT_TEST_EVENT_ID;
}

export function badgesB5TestEventSearch(): string {
  const explicit = process.env.BADGES_B5_TEST_EVENT_SEARCH?.trim();
  if (explicit) return explicit;
  return '20261030072513';
}

export function badgesB5TestEventRowMatch(): string {
  return badgesB5TestEventName();
}

/** B4.2 — Preview as… search (3+ letters; registrant on BADGES_TEST_EVENT). */
export function badgesPreviewRegistrantSearch(): string {
  const explicit = process.env.BADGES_PREVIEW_REGISTRANT_SEARCH?.trim();
  if (explicit && explicit.length >= 3) return explicit;
  return 'martin';
}

/** B4.4.5 — single Applies to event type (Preview 1 has no VSBA "Contest"). */
export const PREVIEW1_DEFAULT_APPLIES_TO_EVENT_TYPE = 'testevent-20260924-105101';

export function badgesAppliesToEventType(): string {
  const explicit = process.env.BADGES_APPLIES_TO_EVENT_TYPE?.trim();
  if (explicit) return explicit;
  if (isPreview1Shell()) return PREVIEW1_DEFAULT_APPLIES_TO_EVENT_TYPE;
  return 'Contest';
}

export function badgesWorkspaceCode(): string {
  return process.env.BADGES_WORKSPACE?.trim() || 'vsba';
}

/** B4.1.2 — Replace field menu: Event Dates row for BADGES_TEST_EVENT (Preview 1 default: Dec 30, 2026). */
export function badgesTestEventDatesReplacePattern(): RegExp {
  const explicit = process.env.BADGES_TEST_EVENT_DATES_REPLACE?.trim();
  if (explicit) {
    return new RegExp(explicit, 'i');
  }
  if (isPreview1Shell()) {
    return /Event Dates\s+Dec\s*30,?\s*2026/i;
  }
  return /Event Dates\s+.*2026/i;
}

