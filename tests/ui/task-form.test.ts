import { describe, expect, it } from "vitest";
import { toTaskInput, valuesFromTask } from "@/features/tasks/TaskForm";
import { DEFAULT_SETTINGS } from "@/domain/types";

const form = (over: Partial<ReturnType<typeof valuesFromTask>>) => ({
  ...valuesFromTask(null, DEFAULT_SETTINGS),
  title: "Lesson",
  dueDate: "2026-12-23",
  dueTime: "19:30",
  endTime: "21:00",
  ...over,
});

describe("task form time modes", () => {
  it("keeps only the times the chosen mode uses", () => {
    expect(toTaskInput(form({ timeMode: "range" }))).toMatchObject({
      dueTime: "19:30",
      endTime: "21:00",
    });
    expect(toTaskInput(form({ timeMode: "start" }))).toMatchObject({
      dueTime: "19:30",
      endTime: null,
    });
    expect(toTaskInput(form({ timeMode: "allDay" }))).toMatchObject({
      dueTime: null,
      endTime: null,
    });
    // Without a date there is no time at all, whatever the mode says.
    expect(toTaskInput(form({ timeMode: "range", dueDate: "" }))).toMatchObject({
      dueTime: null,
      endTime: null,
    });
  });

  it("opens a task in the mode its saved times describe, with its category", () => {
    expect(valuesFromTask(null, DEFAULT_SETTINGS)).toMatchObject({
      timeMode: "allDay",
      category: "other",
    });
    const values = valuesFromTask(null, DEFAULT_SETTINGS, {
      dueDate: "2026-12-23",
      dueTime: "19:30",
      endTime: "21:00",
      category: "study",
    });
    expect(values).toMatchObject({ timeMode: "range", category: "study" });
    expect(toTaskInput(values).category).toBe("study");
  });
});
