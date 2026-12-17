import { z } from "zod";
import {
  OPEN_STATUSES,
  PRIORITY_RANK,
  RECURRENCE_FREQUENCIES,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type OpenTaskStatus,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from "./types";
import { isDateOnly, isTimeOnly, localDeadlineInstant } from "./calendar-date";

export const MAX_TITLE_LENGTH = 200;
export const MAX_DESCRIPTION_LENGTH = 5000;
export const MAX_TAGS_PER_TASK = 20;
export const MAX_TAG_LENGTH = 30;

const dateOnlySchema = z.string().refine(isDateOnly, { error: "Enter a valid date (YYYY-MM-DD)." });

const timeSchema = z.string().refine(isTimeOnly, { error: "Enter a valid time (HH:mm)." });

const recurrenceSchema = z
  .object({
    frequency: z.enum(RECURRENCE_FREQUENCIES),
    interval: z.number().int().min(1, "Interval must be at least 1.").max(366),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7),
    endDate: dateOnlySchema.nullable(),
  })
  .transform((rule) => ({
    ...rule,
    weekdays: [...new Set(rule.weekdays)].sort((a, b) => a - b),
  }));

export const taskInputSchema = z
  .object({
    title: z
      .string()
      .transform((s) => s.trim())
      .pipe(
        z
          .string()
          .min(1, "Title is required.")
          .max(MAX_TITLE_LENGTH, `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`),
      ),
    description: z
      .string()
      .max(
        MAX_DESCRIPTION_LENGTH,
        `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`,
      )
      .nullable(),
    status: z.enum(TASK_STATUSES),
    priority: z.enum(TASK_PRIORITIES),
    projectId: z.string().nullable(),
    dueDate: dateOnlySchema.nullable(),
    dueTime: timeSchema.nullable(),
    endTime: timeSchema.nullable().default(null),
    category: z.enum(TASK_CATEGORIES).default("other"),
    startDate: dateOnlySchema.nullable(),
    reminderOffsetMinutes: z
      .number()
      .int()
      .min(0)
      .max(60 * 24 * 30)
      .nullable(),
    recurrence: recurrenceSchema.nullable(),
    tags: z
      .array(
        z
          .string()
          .transform((s) => s.trim())
          .pipe(z.string().min(1).max(MAX_TAG_LENGTH)),
      )
      .max(MAX_TAGS_PER_TASK, `A task can have at most ${MAX_TAGS_PER_TASK} tags.`),
  })
  .superRefine((value, ctx) => {
    if (value.dueTime && !value.dueDate) {
      ctx.addIssue({
        code: "custom",
        path: ["dueTime"],
        message: "Set a due date before a due time.",
      });
    }
    if (value.endTime && !value.dueTime) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "Set a start time before an end time.",
      });
    }
    if (value.endTime && value.dueTime && value.endTime <= value.dueTime) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "The end time must be after the start time.",
      });
    }
    if (value.reminderOffsetMinutes !== null && !value.dueDate) {
      ctx.addIssue({
        code: "custom",
        path: ["reminderOffsetMinutes"],
        message: "A reminder needs a due date.",
      });
    }
    if (value.recurrence && !value.dueDate) {
      ctx.addIssue({
        code: "custom",
        path: ["recurrence"],
        message: "A recurring task needs a due date to anchor its schedule.",
      });
    }
    if (value.startDate && value.dueDate && value.startDate > value.dueDate) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message: "Start date cannot be after the due date.",
      });
    }
    if (value.recurrence?.endDate && value.dueDate && value.recurrence.endDate < value.dueDate) {
      ctx.addIssue({
        code: "custom",
        path: ["recurrence"],
        message: "The recurrence end date cannot be before the first due date.",
      });
    }
  });

export type TaskInput = z.input<typeof taskInputSchema>;
export type ValidTaskInput = z.output<typeof taskInputSchema>;

export class TaskValidationError extends Error {
  constructor(
    message: string,
    readonly issues: Readonly<Record<string, string>>,
  ) {
    super(message);
    this.name = "TaskValidationError";
  }
}

/** Validates raw input and normalises it (trimmed title, sorted unique recurrence days). */
export function validateTaskInput(input: TaskInput): ValidTaskInput {
  const result = taskInputSchema.safeParse(input);
  if (result.success) return result.data;
  const issues: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "form";
    issues[key] ??= issue.message;
  }
  throw new TaskValidationError("The task is not valid.", issues);
}

// Open statuses move freely between each other (work often goes back from review or testing)
// and can be finished or cancelled. Done can be reopened into any open stage; Cancelled reopens
// as Todo.
const TRANSITIONS: Readonly<Record<TaskStatus, readonly TaskStatus[]>> = {
  todo: ["in_progress", "in_review", "testing", "completed", "cancelled"],
  in_progress: ["todo", "in_review", "testing", "completed", "cancelled"],
  in_review: ["todo", "in_progress", "testing", "completed", "cancelled"],
  testing: ["todo", "in_progress", "in_review", "completed", "cancelled"],
  completed: ["todo", "in_progress", "in_review", "testing"],
  cancelled: ["todo"],
};

export function statusLabel(status: TaskStatus): string {
  switch (status) {
    case "todo":
      return "Todo";
    case "in_progress":
      return "In Progress";
    case "in_review":
      return "In Review";
    case "testing":
      return "Testing";
    case "completed":
      return "Done";
    case "cancelled":
      return "Cancelled";
  }
}

export function canTransition(from: TaskStatus, to: TaskStatus): boolean {
  if (from === to) return true;
  return TRANSITIONS[from].includes(to);
}

export function assertTransition(from: TaskStatus, to: TaskStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(`Cannot change a task from "${from}" to "${to}".`);
  }
}

export function isOpenStatus(status: TaskStatus): status is OpenTaskStatus {
  return (OPEN_STATUSES as readonly TaskStatus[]).includes(status);
}

/** A task is overdue when its deadline has passed and it is still open. */
export function isOverdue(
  task: Pick<Task, "status" | "dueDate" | "dueTime"> & { endTime?: string | null },
  now: Date,
  today: string,
): boolean {
  if (!isOpenStatus(task.status) || !task.dueDate) return false;
  // A task with a time range is overdue once its end has passed.
  const deadline = task.endTime ?? task.dueTime;
  if (deadline) return localDeadlineInstant(task.dueDate, deadline).getTime() < now.getTime();
  return task.dueDate < today;
}

/** Higher priority first; ties broken by earlier due date, then manual order. */
export function comparePriority(a: Task, b: Task): number {
  const byPriority = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
  if (byPriority !== 0) return byPriority;
  const byDue = compareNullableStrings(a.dueDate, b.dueDate);
  if (byDue !== 0) return byDue;
  return a.sortOrder - b.sortOrder;
}

export function completedLast(a: Task, b: Task): number {
  return Number(a.status === "completed") - Number(b.status === "completed");
}

/** Earlier due dates first; undated tasks last. */
export function compareDue(a: Task, b: Task): number {
  const byDue = compareNullableStrings(a.dueDate, b.dueDate);
  if (byDue !== 0) return byDue;
  const byTime = compareNullableStrings(a.dueTime, b.dueTime);
  if (byTime !== 0) return byTime;
  return a.sortOrder - b.sortOrder;
}

function compareNullableStrings(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}

export function priorityLabel(priority: TaskPriority): string {
  switch (priority) {
    case "none":
      return "No priority";
    case "low":
      return "Low";
    case "medium":
      return "Medium";
    case "high":
      return "High";
    case "urgent":
      return "Urgent";
  }
}
