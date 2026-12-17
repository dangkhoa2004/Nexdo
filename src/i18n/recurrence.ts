import { normalizeRule } from "@/domain/recurrence";
import type { RecurrenceRule } from "@/domain/types";
import { common } from "./common";
import { defineMessages, messagesFor } from "./core";

const messages = defineMessages({
  en: {
    daily: "Every day",
    weekdays: (days: string) => `On ${days}`,
    weekly: (n: number, days: string) =>
      `Every ${n > 1 ? `${String(n)} weeks` : "week"} on ${days}`,
    monthly: (n: number) => (n > 1 ? `Every ${String(30 * n)} days` : "Every 30 days"),
    custom: (n: number) => `Every ${String(n)} days`,
    separator: ", ",
  },
  vi: {
    daily: "Hằng ngày",
    weekdays: (days: string) => `Vào ${days}`,
    weekly: (n: number, days: string) =>
      `${n > 1 ? `Mỗi ${String(n)} tuần` : "Hằng tuần"} vào ${days}`,
    monthly: (n: number) => (n > 1 ? `Mỗi ${String(30 * n)} ngày` : "Mỗi 30 ngày"),
    custom: (n: number) => `Mỗi ${String(n)} ngày`,
    separator: ", ",
  },
  zh: {
    daily: "每天",
    weekdays: (days: string) => `每${days}`,
    weekly: (n: number, days: string) => `${n > 1 ? `每 ${String(n)} 周` : "每周"}的${days}`,
    monthly: (n: number) => (n > 1 ? `每 ${String(30 * n)} 天` : "每 30 天"),
    custom: (n: number) => `每 ${String(n)} 天`,
    separator: "、",
  },
});

/** Human-readable description of a recurrence rule in the current language. */
export function describeRecurrence(rule: RecurrenceRule): string {
  const r = normalizeRule(rule);
  const t = messagesFor(messages);
  const names = messagesFor(common).weekdaysShort;
  const days = r.weekdays.map((d) => names[d] ?? "").join(t.separator);
  switch (r.frequency) {
    case "daily":
      return t.daily;
    case "weekdays":
      return t.weekdays(days);
    case "weekly":
      return t.weekly(r.interval, days);
    case "monthly":
      return t.monthly(r.interval);
    case "custom":
      return t.custom(r.interval);
  }
}
