import { isOpenStatus } from "@/domain/task-rules";
import type { DataStore } from "../storage/data-store";

export interface CompletionCounts {
  today: number;
  week: number;
  month: number;
}

export interface CompletionDay {
  day: string;
  completed: number;
}

export interface OverviewCounts {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
}

/**
 * Read-only analytics. Completions come from the append-only completion log, so history
 * survives reopening, recurrence advances and task deletion.
 */
export class StatsRepository {
  constructor(private readonly store: DataStore) {}

  completionCounts(
    startOfTodayIso: string,
    startOfWeekIso: string,
    startOfMonthIso: string,
  ): Promise<CompletionCounts> {
    return Promise.resolve(
      this.store.read((doc) => {
        const since = (iso: string) => doc.completions.filter((c) => c.completedAt >= iso).length;
        return {
          today: since(startOfTodayIso),
          week: since(startOfWeekIso),
          month: since(startOfMonthIso),
        };
      }),
    );
  }

  /** Completions per local day between two local days (inclusive). */
  completionsByDay(fromDay: string, toDay: string): Promise<CompletionDay[]> {
    return Promise.resolve(
      this.store.read((doc) => {
        const byDay = new Map<string, number>();
        for (const c of doc.completions) {
          if (c.localDay < fromDay || c.localDay > toDay) continue;
          byDay.set(c.localDay, (byDay.get(c.localDay) ?? 0) + 1);
        }
        return [...byDay.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([day, completed]) => ({ day, completed }));
      }),
    );
  }

  /** Counts over current tasks. Cancelled tasks are left out. */
  overview(today: string): Promise<OverviewCounts> {
    return Promise.resolve(
      this.store.read((doc) => {
        const counts: OverviewCounts = { total: 0, completed: 0, pending: 0, overdue: 0 };
        for (const t of doc.tasks) {
          if (t.status === "cancelled") continue;
          counts.total += 1;
          if (t.status === "completed") counts.completed += 1;
          if (isOpenStatus(t.status)) {
            counts.pending += 1;
            if (t.dueDate !== null && t.dueDate < today) counts.overdue += 1;
          }
        }
        return counts;
      }),
    );
  }
}
