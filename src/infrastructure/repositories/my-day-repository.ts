import type { MyDayEntry } from "@/domain/types";
import { nextMyDaySortOrder } from "@/domain/my-day";
import { NotFoundError } from "@/infrastructure/errors";
import type { DataStore } from "../storage/data-store";

export class MyDayRepository {
  constructor(
    private readonly store: DataStore,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Entries for one local day only. Older days are history and are never returned here. */
  entriesFor(day: string): Promise<MyDayEntry[]> {
    return Promise.resolve(
      this.store.read((doc) =>
        doc.myDay
          .filter((e) => e.day === day)
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((e) => ({ ...e })),
      ),
    );
  }

  /** Adding a task that is already in the day's list does nothing. */
  async add(taskId: string, day: string): Promise<void> {
    await this.store.mutate((doc) => {
      if (!doc.tasks.some((t) => t.id === taskId)) {
        throw new NotFoundError(`Task ${taskId} does not exist.`);
      }
      const entries = doc.myDay.filter((e) => e.day === day);
      if (entries.some((e) => e.taskId === taskId)) return;
      doc.myDay.push({
        taskId,
        day,
        sortOrder: nextMyDaySortOrder(entries, day),
        addedAt: this.now().toISOString(),
      });
    });
  }

  async remove(taskId: string, day: string): Promise<void> {
    await this.store.mutate((doc) => {
      doc.myDay = doc.myDay.filter((e) => !(e.taskId === taskId && e.day === day));
    });
  }

  /** Persists the order of one day's list. Other days are untouched. */
  async reorder(day: string, orderedTaskIds: readonly string[]): Promise<void> {
    await this.store.mutate((doc) => {
      orderedTaskIds.forEach((taskId, index) => {
        const entry = doc.myDay.find((e) => e.taskId === taskId && e.day === day);
        if (entry) entry.sortOrder = index;
      });
    });
  }
}
