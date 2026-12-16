import { describe, expect, it } from "vitest";
import {
  dailyLoads,
  focusHours,
  parsePlanningState,
  suggestTasks,
  workloadLevel,
  workloadMinutes,
} from "@/domain/planning";
import type { FocusSession, Task } from "@/domain/types";

function task(over: Partial<Task> = {}): Task {
  return {
    id: "a",
    title: "Task",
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
    ...over,
  };
}

describe("smart planning", () => {
  it("uses scheduled duration and excludes closed and undated tasks from the calendar", () => {
    const timed = task({ dueDate: "2026-12-16", dueTime: "09:00", endTime: "10:30" });
    expect(workloadMinutes(timed)).toBe(90);
    expect(workloadMinutes(task())).toBe(30);
    expect(
      dailyLoads([timed, task({ dueDate: "2026-12-16", status: "completed" }), task()]).get(
        "2026-12-16",
      ),
    ).toBe(90);
    expect([0, 120, 121, 240, 241].map(workloadLevel)).toEqual([
      "none",
      "low",
      "medium",
      "medium",
      "high",
    ]);
  });

  it("resets daily energy and retains task requirements", () => {
    const raw = JSON.stringify({
      day: "2026-12-15",
      energy: "high",
      taskEnergy: { a: "low", b: "invalid" },
    });
    expect(parsePlanningState(raw, "2026-12-16")).toEqual({
      day: "2026-12-16",
      energy: "medium",
      taskEnergy: { a: "low" },
    });
    expect(parsePlanningState("{broken", "2026-12-16").energy).toBe("medium");
  });

  it("ranks overdue work above undated work and penalizes energy mismatch", () => {
    const state = { day: "2026-12-16", energy: "low" as const, taskEnergy: { a: "high" as const } };
    const ranked = suggestTasks(
      [
        task(),
        task({ id: "b", dueDate: "2026-12-15" }),
        task({ id: "c", status: "cancelled" }),
        task({ id: "d", title: "Other" }),
      ],
      state,
      "2026-12-16",
    );
    expect(ranked[0]?.task.id).toBe("b");
    expect(ranked).toHaveLength(3);
    expect(ranked.find((item) => item.task.id === "a")?.score).toBeLessThan(
      ranked.find((item) => item.task.id === "d")?.score ?? 0,
    );
  });

  it("counts abandoned focus attempts but excludes breaks and their minutes", () => {
    const session: FocusSession = {
      id: "s",
      kind: "focus",
      plannedMs: 60000,
      elapsedMs: 60000,
      outcome: "completed",
      taskId: null,
      startedAt: "2026-12-16T09:00:00",
      endedAt: "",
      localDay: "2026-12-16",
    };
    const hours = focusHours([
      session,
      { ...session, outcome: "abandoned" },
      { ...session, kind: "short_break" },
    ]);
    expect(hours[9]).toEqual({ hour: 9, count: 1, attempts: 2, minutes: 1 });
  });
});
