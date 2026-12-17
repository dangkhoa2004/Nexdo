/**
 * Recurrence model (documented in docs/FEATURES.md).
 *
 * - A recurring task is ONE record. Its due date is advanced to the next occurrence when an
 *   occurrence is completed. Future instances are never materialised, so no unbounded
 *   generation happens.
 * - Occurrences are anchored on the task's original due date (the anchor). A "monthly" rule
 *   is a 30-day cycle: every 30 x interval days from the anchor (17 Dec -> 16 Jan -> 15 Feb).
 * - Missed occurrences are skipped, not backfilled: the next occurrence is always strictly
 *   after the later of the completed occurrence date and today.
 * - An occurrence after the rule's endDate does not exist; the task then stops recurring.
 * - All computation is calendar arithmetic on "YYYY-MM-DD" values, so DST and time zones
 *   cannot shift a date.
 */
import { dateFromIndex, dayIndex, weekdayOf } from "./calendar-date";
import type { RecurrenceRule } from "./types";

/** A monthly cycle is 30 days long, not the same day next month. */
const DAYS_PER_MONTH = 30;
const WEEKDAYS_MON_FRI = [1, 2, 3, 4, 5] as const;

/** Normalises a rule: "weekdays" always uses interval 1; weekday lists are sorted and unique. */
export function normalizeRule(rule: RecurrenceRule): RecurrenceRule {
  const weekdays = [...new Set(rule.weekdays)].sort((a, b) => a - b);
  if (rule.frequency === "weekdays") {
    return {
      ...rule,
      interval: 1,
      weekdays: weekdays.length > 0 ? weekdays : [...WEEKDAYS_MON_FRI],
    };
  }
  return { ...rule, weekdays };
}

/**
 * First occurrence date strictly after `after` and on or after `anchor`.
 * Returns null when the rule has ended.
 */
export function nextOccurrence(rule: RecurrenceRule, anchor: string, after: string): string | null {
  const r = normalizeRule(rule);
  const anchorIdx = dayIndex(anchor);
  let start = Math.max(anchorIdx, dayIndex(after) + 1);
  for (;;) {
    const found = findOccurrenceIdx(r, anchorIdx, start);
    if (found === null) return null;
    const date = dateFromIndex(found);
    if (r.endDate !== null && date > r.endDate) return null;
    if (!r.excludedDates?.includes(date)) return date;
    start = found + 1;
  }
}

function findOccurrenceIdx(r: RecurrenceRule, anchorIdx: number, start: number): number | null {
  switch (r.frequency) {
    case "daily":
    case "custom":
    case "monthly": {
      const step =
        r.frequency === "daily"
          ? 1
          : r.frequency === "monthly"
            ? DAYS_PER_MONTH * r.interval
            : r.interval;
      const k = Math.ceil((start - anchorIdx) / step);
      return anchorIdx + k * step;
    }
    case "weekly":
    case "weekdays":
      return findWeeklyIdx(r, anchorIdx, start);
  }
}

function findWeeklyIdx(r: RecurrenceRule, anchorIdx: number, start: number): number {
  const interval = r.frequency === "weekdays" ? 1 : r.interval;
  const days = r.weekdays.length > 0 ? r.weekdays : [weekdayOf(dateFromIndex(anchorIdx))];
  // Weeks run Sunday..Saturday; week 0 is the week containing the anchor.
  const anchorWeekStart = anchorIdx - weekdayOf(dateFromIndex(anchorIdx));
  const limit = start + 7 * interval + 7;
  for (let d = start; d <= limit; d++) {
    const weekNo = Math.floor((d - anchorWeekStart) / 7);
    if (weekNo % interval !== 0) continue;
    if (days.includes(weekdayOf(dateFromIndex(d)))) return d;
  }
  return limit; // unreachable for valid rules; keeps the function total
}

/**
 * Every occurrence of a rule whose stored due date is `dueDate` and that falls between `from` and
 * `to` (inclusive). The stored date is included when it is in range; later ones are computed.
 */
export function occurrencesInRange(
  rule: RecurrenceRule,
  anchor: string,
  dueDate: string,
  from: string,
  to: string,
): string[] {
  const out: string[] = [];
  if (dueDate >= from && dueDate <= to) out.push(dueDate);
  // Start just before the window (or at the stored date, when that is later) so the walk
  // covers only the window.
  let cursor = dueDate >= from ? dueDate : dateFromIndex(dayIndex(from) - 1);
  for (let guard = 0; guard < 1000; guard++) {
    const next = nextOccurrence(rule, anchor, cursor);
    if (next === null || next > to) break;
    if (next >= from) out.push(next);
    cursor = next;
  }
  return out;
}

export interface CompletionAdvance {
  /** Next due date, or null if the recurrence has ended and the task should stop recurring. */
  nextDueDate: string | null;
}

/**
 * Computes the next due date after an occurrence is completed on `today`.
 * Occurrences that were missed (due before today) are skipped.
 */
export function advanceAfterCompletion(
  rule: RecurrenceRule,
  anchor: string,
  completedDueDate: string,
  today: string,
): CompletionAdvance {
  const later = completedDueDate > today ? completedDueDate : today;
  return { nextDueDate: nextOccurrence(rule, anchor, later) };
}

export function describeRule(rule: RecurrenceRule): string {
  const r = normalizeRule(rule);
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  switch (r.frequency) {
    case "daily":
      return "Every day";
    case "weekdays":
      return `On ${r.weekdays.map((d) => names[d]).join(", ")}`;
    case "weekly":
      return `Every ${r.interval > 1 ? `${r.interval} weeks` : "week"} on ${r.weekdays.map((d) => names[d]).join(", ")}`;
    case "monthly":
      return `Every ${DAYS_PER_MONTH * r.interval} days`;
    case "custom":
      return `Every ${r.interval} days`;
  }
}
