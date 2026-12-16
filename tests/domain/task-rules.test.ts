import { describe, expect, it } from "vitest";
import {
  assertTransition,
  canTransition,
  comparePriority,
  isOverdue,
  MAX_TITLE_LENGTH,
  validateTaskInput,
  TaskValidationError,
} from "@/domain/task-rules";
import type { Task } from "@/domain/types";

const base = {
  title: "Write report",
  description: null,
  status: "todo" as const,
  priority: "none" as const,
  projectId: null,
  dueDate: null,
  dueTime: null,
  startDate: null,
  reminderOffsetMinutes: null,
  recurrence: null,
  tags: [],
};

function task(over: Partial<Task>): Task {
  return {
    id: "t",
    title: "t",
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
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    completedAt: null,
    ...over,
  };
}

describe("validateTaskInput", () => {
  it("trims the title and de-duplicates recurrence weekdays", () => {
    const v = validateTaskInput({
      ...base,
      title: "  Ship it  ",
      dueDate: "2026-04-01",
      recurrence: { frequency: "weekly", interval: 1, weekdays: [3, 1, 3], endDate: null },
    });
    expect(v.title).toBe("Ship it");
    expect(v.recurrence?.weekdays).toEqual([1, 3]);
  });

  it("rejects an empty title", () => {
    expect(() => validateTaskInput({ ...base, title: "   " })).toThrow(TaskValidationError);
  });

  it("rejects titles longer than the limit", () => {
    expect(() => validateTaskInput({ ...base, title: "x".repeat(MAX_TITLE_LENGTH + 1) })).toThrow(
      TaskValidationError,
    );
  });

  it("accepts a start-end range and rejects an end time that is not after the start", () => {
    const v = validateTaskInput({
      ...base,
      dueDate: "2026-04-01",
      dueTime: "19:30",
      endTime: "21:00",
      category: "study",
    });
    expect(v.endTime).toBe("21:00");
    expect(v.category).toBe("study");
    // Older callers that know nothing about the new fields get an untimed end and "other".
    expect(validateTaskInput(base)).toMatchObject({ endTime: null, category: "other" });

    for (const endTime of ["19:30", "18:00"]) {
      try {
        validateTaskInput({ ...base, dueDate: "2026-04-01", dueTime: "19:30", endTime });
        expect.unreachable();
      } catch (e) {
        expect((e as TaskValidationError).issues.endTime).toBe(
          "The end time must be after the start time.",
        );
      }
    }
    try {
      validateTaskInput({ ...base, dueDate: "2026-04-01", endTime: "21:00" });
      expect.unreachable();
    } catch (e) {
      expect((e as TaskValidationError).issues.endTime).toBe(
        "Set a start time before an end time.",
      );
    }
  });

  it("treats a timed task as overdue once its end time has passed", () => {
    const now = new Date(2026, 3, 1, 20, 0);
    const timed = { status: "todo" as const, dueDate: "2026-04-01", dueTime: "19:30" };
    expect(isOverdue(timed, now, "2026-04-01")).toBe(true);
    expect(isOverdue({ ...timed, endTime: "21:00" }, now, "2026-04-01")).toBe(false);
  });

  it("rejects a due time without a due date", () => {
    try {
      validateTaskInput({ ...base, dueTime: "09:00" });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(TaskValidationError);
      expect((e as TaskValidationError).issues["dueTime"]).toMatch(/due date/i);
    }
  });

  it("rejects an impossible calendar date such as 2026-02-30", () => {
    expect(() => validateTaskInput({ ...base, dueDate: "2026-02-30" })).toThrow(
      TaskValidationError,
    );
  });

  it("requires a due date for a reminder and for recurrence", () => {
    expect(() => validateTaskInput({ ...base, reminderOffsetMinutes: 10 })).toThrow(
      TaskValidationError,
    );
    expect(() =>
      validateTaskInput({
        ...base,
        recurrence: { frequency: "daily", interval: 1, weekdays: [], endDate: null },
      }),
    ).toThrow(TaskValidationError);
  });

  it("rejects a start date after the due date", () => {
    expect(() =>
      validateTaskInput({ ...base, dueDate: "2026-05-01", startDate: "2026-05-02" }),
    ).toThrow(TaskValidationError);
  });
});

describe("status transitions", () => {
  it("allows open -> completed and completed -> todo (reopen)", () => {
    expect(canTransition("todo", "completed")).toBe(true);
    expect(canTransition("in_progress", "completed")).toBe(true);
    expect(canTransition("completed", "todo")).toBe(true);
  });

  it("does not allow completed -> cancelled directly", () => {
    expect(canTransition("completed", "cancelled")).toBe(false);
    expect(() => {
      assertTransition("completed", "cancelled");
    }).toThrow(/Cannot change/);
  });

  it("treats a no-op transition as allowed", () => {
    expect(canTransition("cancelled", "cancelled")).toBe(true);
  });
});

describe("isOverdue", () => {
  const now = new Date(2026, 2, 10, 12, 0, 0);

  it("date-only deadline is overdue only after its day", () => {
    expect(isOverdue(task({ dueDate: "2026-03-09" }), now, "2026-03-10")).toBe(true);
    expect(isOverdue(task({ dueDate: "2026-03-10" }), now, "2026-03-10")).toBe(false);
  });

  it("timed deadline is overdue once the local instant has passed", () => {
    expect(isOverdue(task({ dueDate: "2026-03-10", dueTime: "11:00" }), now, "2026-03-10")).toBe(
      true,
    );
    expect(isOverdue(task({ dueDate: "2026-03-10", dueTime: "13:00" }), now, "2026-03-10")).toBe(
      false,
    );
  });

  it("completed or cancelled tasks are never overdue", () => {
    expect(isOverdue(task({ dueDate: "2026-01-01", status: "completed" }), now, "2026-03-10")).toBe(
      false,
    );
    expect(isOverdue(task({ dueDate: "2026-01-01", status: "cancelled" }), now, "2026-03-10")).toBe(
      false,
    );
  });
});

describe("comparePriority", () => {
  it("orders urgent before high before none, then by due date", () => {
    const urgent = task({ id: "u", priority: "urgent", dueDate: "2026-06-01" });
    const high = task({ id: "h", priority: "high", dueDate: "2026-01-01" });
    const none = task({ id: "n", priority: "none", dueDate: "2026-01-01" });
    const sorted = [none, high, urgent].sort(comparePriority).map((t) => t.id);
    expect(sorted).toEqual(["u", "h", "n"]);
  });

  it("breaks priority ties by earlier due date", () => {
    const later = task({ id: "a", priority: "medium", dueDate: "2026-02-10" });
    const earlier = task({ id: "b", priority: "medium", dueDate: "2026-02-01" });
    expect([later, earlier].sort(comparePriority).map((t) => t.id)).toEqual(["b", "a"]);
  });
});
