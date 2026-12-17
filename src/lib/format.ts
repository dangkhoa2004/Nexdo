import { addDays, dayIndex, toLocalDateString } from "@/domain/calendar-date";
import { common } from "@/i18n/common";
import { localeTag, messagesFor } from "@/i18n/core";

/** A local "YYYY-MM-DD" date at noon, so formatting never crosses a day boundary. */
export function dateAtNoon(date: string): Date {
  return new Date(`${date}T12:00:00`);
}

// Calendar grids and lists reuse a small set of formats across many rows.
const dateFormats = new Map<string, Intl.DateTimeFormat>();

/** Formats a local "YYYY-MM-DD" date in the current language. */
export function formatDate(date: string, options: Intl.DateTimeFormatOptions): string {
  const locale = localeTag();
  const key = locale + JSON.stringify(options);
  let formatter = dateFormats.get(key);
  if (!formatter) {
    if (dateFormats.size >= 32) dateFormats.clear();
    formatter = new Intl.DateTimeFormat(locale, options);
    dateFormats.set(key, formatter);
  }
  return formatter.format(dateAtNoon(date));
}

/** Formats an instant in the current language. */
export function formatInstant(value: string | Date, options?: Intl.DateTimeFormatOptions): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString(localeTag(), options);
}

/** "Today", "Tomorrow", a weekday this week, or a short date, in the current language. */
export function relativeDayLabel(date: string, today: string): string {
  const t = messagesFor(common).days;
  if (date === today) return t.today;
  if (date === addDays(today, 1)) return t.tomorrow;
  if (date === addDays(today, -1)) return t.yesterday;
  const diff = dayIndex(date) - dayIndex(today);
  if (diff > 0 && diff < 7) return formatDate(date, { weekday: "long" });
  return formatDate(date, { day: "numeric", month: "short", year: "numeric" });
}

export function dueLabel(
  dueDate: string | null,
  dueTime: string | null,
  today: string,
  endTime: string | null = null,
): string | null {
  if (!dueDate) return null;
  const day = relativeDayLabel(dueDate, today);
  return dueTime ? `${day}, ${timeRange(dueTime, endTime)}` : day;
}

/** "19:30" or "19:30–21:00". */
export function timeRange(start: string, end: string | null): string {
  return end ? `${start}–${end}` : start;
}

export function formatDuration(ms: number): string {
  const t = messagesFor(common).duration;
  const totalMinutes = Math.round(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return t.minutes(minutes);
  return minutes === 0 ? t.hours(hours) : t.hoursMinutes(hours, minutes);
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60)
    .toString()
    .padStart(2, "0");
  const s = (total % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function todayString(now: Date = new Date()): string {
  return toLocalDateString(now);
}

export function greeting(now: Date): string {
  const t = messagesFor(common).greeting;
  const h = now.getHours();
  if (h < 5) return t.night;
  if (h < 12) return t.morning;
  if (h < 18) return t.afternoon;
  return t.evening;
}
