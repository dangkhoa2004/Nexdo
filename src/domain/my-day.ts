/**
 * My Day policy.
 *
 * - Membership is stored separately from due dates (my_day_entries), so a task can be in My Day
 *   without a deadline.
 * - Entries are scoped to a local calendar day. When the local date changes, the My Day list
 *   for the new day starts empty. Old entries are kept (they are history) but are never shown
 *   as today's plan. Underlying tasks are never deleted by a reset.
 * - Unfinished tasks from a previous day are offered back via `unfinishedFromDay`; they are
 *   never re-added automatically.
 */
import { isOpenStatus, isOverdue } from "./task-rules";
import type { MyDayEntry, Task } from "./types";

export interface MyDayPartition {
  overdue: Task[];
  planned: Task[];
  completed: Task[];
}

export function partitionMyDay(
  tasks: readonly Task[],
  entries: readonly MyDayEntry[],
  day: string,
  now: Date,
): MyDayPartition {
  const byId = new Map(tasks.map((t) => [t.id, t] as const));
  const ordered = entries
    .filter((e) => e.day === day)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((e) => byId.get(e.taskId))
    .filter((t): t is Task => t !== undefined);

  const partition: MyDayPartition = { overdue: [], planned: [], completed: [] };
  for (const task of ordered) {
    if (task.status === "completed") partition.completed.push(task);
    else if (task.status === "cancelled") continue;
    else if (isOverdue(task, now, day)) partition.overdue.push(task);
    else partition.planned.push(task);
  }
  return partition;
}

/** Tasks that were in My Day on `previousDay` and are still open. */
export function unfinishedFromDay(
  tasks: readonly Task[],
  entries: readonly MyDayEntry[],
  previousDay: string,
): Task[] {
  const ids = new Set(entries.filter((e) => e.day === previousDay).map((e) => e.taskId));
  return tasks.filter((t) => ids.has(t.id) && isOpenStatus(t.status));
}

/** Next sort order for appending to a day's list. */
export function nextMyDaySortOrder(entries: readonly MyDayEntry[], day: string): number {
  let max = -1;
  for (const e of entries) if (e.day === day && e.sortOrder > max) max = e.sortOrder;
  return max + 1;
}
