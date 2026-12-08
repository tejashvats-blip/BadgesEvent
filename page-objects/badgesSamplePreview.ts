function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Preview 1 / workspace sample event (badge designer sample preview). */
export const DEFAULT_SAMPLE_EVENT_NAME = 'Annual summar conference';

/** Event Upgrades / older Preview 1 sample chip text (often with `· Day 1`). */
export const LEGACY_SAMPLE_EVENT_NAME = 'Annual Leadership Summit';

/** Sample Event dates on the badge card and in Replace field samples. */
export const DEFAULT_SAMPLE_EVENT_DATES_DISPLAY = 'Oct 14 2026';

export function badgesSampleEventName(): string {
  return process.env.BADGES_SAMPLE_EVENT_NAME?.trim() || DEFAULT_SAMPLE_EVENT_NAME;
}

/** Accepted sample Event name lines on the badge (either deployment sample is OK). */
export function badgesSampleEventNameCandidates(): string[] {
  const extra = process.env.BADGES_SAMPLE_EVENT_NAME_ALTERNATES?.split(',').map((s) => s.trim()).filter(Boolean) ?? [];
  return [...new Set([badgesSampleEventName(), LEGACY_SAMPLE_EVENT_NAME, ...extra])];
}

export function badgesSampleField1TextPattern(): RegExp {
  const parts = badgesSampleEventNameCandidates().map((n) => escapeRegExp(n));
  return new RegExp(parts.join('|'), 'i');
}

export function isSampleField1Expectation(expectedText: string): boolean {
  const norm = expectedText.trim().toLowerCase();
  return badgesSampleEventNameCandidates().some((c) => c.toLowerCase() === norm);
}

/** Optional picker filter when Sample data is not the first row (legacy / env override). */
export function badgesSampleEventPickerSearch(): string {
  const explicit = process.env.BADGES_SAMPLE_EVENT_SEARCH?.trim();
  if (explicit) return explicit;
  return 'Sample';
}

/** Visible date line on the sample badge (card, editors). */
export function badgesSampleEventDatesDisplay(): string {
  return process.env.BADGES_SAMPLE_EVENT_DATES_DISPLAY?.trim() || DEFAULT_SAMPLE_EVENT_DATES_DISPLAY;
}

/** Sample Event dates on badge card, editors, and B3 hover checks (single day or range). */
export function badgesSampleEventDatesPattern(): RegExp {
  const explicit = process.env.BADGES_SAMPLE_EVENT_DATES_PATTERN?.trim();
  if (explicit) return new RegExp(explicit, 'i');
  return badgesSampleEventDatesCardPattern();
}

/** Leading month token on the Event Dates line (e.g. `Oct` or `Octoberober` from `Octoberober 14–16, 2026`). */
export function eventDatesMonthPrefixFromLine(line: string): string {
  const trimmed = line.trim();
  const match = trimmed.match(/^([A-Za-z]+)/);
  return match?.[1] ?? '';
}

/** Oct / October sample date body — single day or range (Oct 14 2026 vs Oct 14–16, 2026). */
function sampleEventDatesMonthDayPattern(month: string): string {
  const m = escapeRegExp(month);
  return `${m}\\s*14(?:\\s*[–—-]\\s*\\d+)?,?\\s*2026`;
}

/** Badge card — dates may render as a range (Oct 14–16, 2026) or single day (Oct 14 2026). */
export function badgesSampleEventDatesCardPattern(): RegExp {
  const explicit = process.env.BADGES_SAMPLE_EVENT_DATES_CARD_PATTERN?.trim();
  if (explicit) return new RegExp(explicit, 'i');
  return new RegExp(sampleEventDatesMonthDayPattern('Oct'), 'i');
}

/** B3.6.3 — whole-value Oct warning when Event Dates is a range on sample preview. */
export function badgesOctWholeValueOverrideWarningPattern(): RegExp {
  const explicit = process.env.BADGES_OCT_WHOLE_VALUE_WARNING?.trim();
  if (explicit) return new RegExp(explicit, 'is');
  const dates = sampleEventDatesMonthDayPattern('Oct');
  return new RegExp(
    `'Oct'\\s+is part of Event Dates\\s*\\(\\s*'${dates}'\\s*\\)[^.]*not the whole of it[^.]*would not fire`,
    'is'
  );
}

/** B3.6.4 — contains-mode hint after Swap it wherever it appears. */
export function badgesOctContainsOverrideHintPattern(): RegExp {
  const explicit = process.env.BADGES_OCT_CONTAINS_OVERRIDE_HINT?.trim();
  if (explicit) return new RegExp(explicit, 'is');
  const abbrev = sampleEventDatesMonthDayPattern('Oct');
  const full = sampleEventDatesMonthDayPattern('October');
  return new RegExp(
    `On this badge, Event Dates prints\\s*[“"']\\s*${full}\\s*[”"']\\s*instead of\\s*[“"']\\s*${abbrev}\\s*[”"']`,
    'is'
  );
}

/** Replace / Insert field menu row for Event Dates (single day or Oct 14–16, 2026 range). */
export function badgesSampleEventDatesReplaceOptionPattern(): RegExp {
  const explicit = process.env.BADGES_SAMPLE_EVENT_DATES_REPLACE?.trim();
  if (explicit) return new RegExp(explicit, 'i');
  const dates = badgesSampleEventDatesCardPattern();
  return new RegExp(`Event Dates\\s+${dates.source}`, dates.flags.includes('i') ? 'i' : '');
}

/** Replace field menu row for Event Name on sample preview. */
export function badgesSampleEventNameReplaceOptionPattern(): RegExp {
  const names = badgesSampleEventNameCandidates().map((n) => escapeRegExp(n)).join('|');
  return new RegExp(`Event Name\\s+(?:${names})`, 'i');
}

export function badgesSamplePreviewButtonPattern(): RegExp {
  const names = badgesSampleEventNameCandidates().map((n) => escapeRegExp(n)).join('|');
  return new RegExp(`Preview using|Sample data|(?:${names})`, 'i');
}

/** Full month spelling used after B3.6.4 contains override (October …). */
export function badgesSampleEventDatesFullMonthDisplay(): string {
  const explicit = process.env.BADGES_SAMPLE_EVENT_DATES_FULL_MONTH?.trim();
  if (explicit) return explicit;
  const abbrev = badgesSampleEventDatesDisplay();
  return abbrev.replace(/^Oct\b/i, 'October');
}
