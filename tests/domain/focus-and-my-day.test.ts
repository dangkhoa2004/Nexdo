import { describe, expect, it } from "vitest";
import {
  createTimer,
  elapsedMs,
  fromPersisted,
  isFinished,
  nextPhaseAfterFocus,
  pause,
  remainingMs,
  reset,
  startOrResume,
  toPersisted,
} from "@/domain/focus-timer";
import { partitionMyDay, unfinishedFromDay, nextMyDaySortOrder } from "@/domain/my-day";
import type { MyDayEntry, Task } from "@/domain/types";

describe("focus timer (monotonic clock, no tick counting)", () => {
  it("accumulates only while running, across pause and resume", () => {
    let s = createTimer("focus", 25 * 60_000);
    s = startOrResume(s, 1_000);
    expect(elapsedMs(s, 61_000)).toBe(60_000);
    s = pause(s, 61_000);
    expect(elapsedMs(s, 999_999)).toBe(60_000); // paused time does not count
    s = startOrResume(s, 500_000);
    expect(elapsedMs(s, 510_000)).toBe(70_000);
  });

  it("finishes exactly at the planned duration and never goes negative", () => {
    const s = startOrResume(createTimer("short_break", 5_000), 0);
    expect(remainingMs(s, 2_000)).toBe(3_000);
    expect(isFinished(s, 5_000)).toBe(true);
    expect(remainingMs(s, 99_000)).toBe(0);
  });

  it("reset returns to idle with no elapsed time", () => {
    const s = reset(pause(startOrResume(createTimer("focus", 10_000), 0), 4_000));
    expect(s.status).toBe("idle");
    expect(elapsedMs(s, 100_000)).toBe(0);
  });

  it("recovers a running timer after restart using wall-clock time that passed", () => {
    const running = startOrResume(createTimer("focus", 25 * 60_000), 0);
    const persisted = toPersisted(running, 1_700_000_000_000);
    // App was closed for 3 minutes while the timer was running.
    const recovered = fromPersisted(persisted, 1_700_000_000_000 + 180_000, 42);
    expect(elapsedMs(recovered, 42)).toBe(180_000);
    expect(recovered.status).toBe("running");
  });

  it("does not move a paused timer on recovery", () => {
    const paused = pause(startOrResume(createTimer("focus", 60_000), 0), 20_000);
    const recovered = fromPersisted(toPersisted(paused, 0), 999_999_999, 0);
    expect(elapsedMs(recovered, 0)).toBe(20_000);
  });

  it("clamps backwards clock jumps to zero instead of negative time", () => {
    const running = startOrResume(createTimer("focus", 60_000), 0);
    const persisted = toPersisted(running, 1_000_000);
    const recovered = fromPersisted(persisted, 500_000, 0);
    expect(elapsedMs(recovered, 0)).toBe(0);
  });

  it("rejects a non-positive duration", () => {
    expect(() => createTimer("focus", 0)).toThrow(RangeError);
  });

  it("uses a long break after the configured number of focus blocks", () => {
    expect(nextPhaseAfterFocus(1, 4)).toBe("short_break");
    expect(nextPhaseAfterFocus(4, 4)).toBe("long_break");
    expect(nextPhaseAfterFocus(8, 4)).toBe("long_break");
  });
});

const taskBase: Task = {
  id: "x",
  title: "x",
  description: null,
  status: "todo",
  priority: "none",
  projectId: null,
  dueDate: null,
  dueTime: null,
  endTime: null,
  category: "other",
  startDate: null,
  reminder: null,
  recurrence: null,
  occurrenceCount: 0,
  tags: [],
  subtaskTotal: 0,
  subtaskCompleted: 0,
  sortOrder: 0,
  createdAt: "",
  updatedAt: "",
  completedAt: null,
};

describe("My Day policy", () => {
  const now = new Date(2026, 2, 10, 9, 0, 0);
  const today = "2026-03-10";
  const tasks: Task[] = [
    { ...taskBase, id: "a", title: "a", dueDate: "2026-03-09" }, // overdue
    { ...taskBase, id: "b", title: "b" }, // no deadline, planned
    { ...taskBase, id: "c", title: "c", status: "completed", completedAt: "x" },
    { ...taskBase, id: "d", title: "d", status: "cancelled" },
  ];
  const entries: MyDayEntry[] = [
    { taskId: "b", day: today, sortOrder: 1, addedAt: "" },
    { taskId: "a", day: today, sortOrder: 0, addedAt: "" },
    { taskId: "c", day: today, sortOrder: 2, addedAt: "" },
    { taskId: "d", day: today, sortOrder: 3, addedAt: "" },
    { taskId: "b", day: "2026-03-09", sortOrder: 0, addedAt: "" },
  ];

  it("partitions today's entries; a task need not have a deadline", () => {
    const p = partitionMyDay(tasks, entries, today, now);
    expect(p.overdue.map((t) => t.id)).toEqual(["a"]);
    expect(p.planned.map((t) => t.id)).toEqual(["b"]);
    expect(p.completed.map((t) => t.id)).toEqual(["c"]);
  });

  it("ignores entries from other days, so a new day starts empty", () => {
    const p = partitionMyDay(tasks, entries, "2026-03-11", now);
    expect(p.overdue.length + p.planned.length + p.completed.length).toBe(0);
  });

  it("offers unfinished tasks from a previous day without re-adding them", () => {
    const unfinished = unfinishedFromDay(tasks, entries, "2026-03-09");
    expect(unfinished.map((t) => t.id)).toEqual(["b"]);
  });

  it("appends new entries after the existing maximum order", () => {
    expect(nextMyDaySortOrder(entries, today)).toBe(4);
    expect(nextMyDaySortOrder([], today)).toBe(0);
  });
});
