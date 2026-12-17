/**
 * Core domain types. These are framework-free and shared by every layer.
 *
 * Date/time conventions (see docs/DATA_STORAGE.md):
 * - Absolute instants (createdAt, updatedAt, completedAt, reminder fire times, session times)
 *   are UTC ISO-8601 strings ending in "Z".
 * - Date-only values (dueDate, startDate, My Day day, recurrence endDate) are local calendar
 *   dates formatted "YYYY-MM-DD". They are never converted to midnight UTC.
 * - dueTime is a local wall-clock "HH:mm" that is only meaningful together with dueDate.
 */

/** Workflow order: Todo → In Progress → In Review → Testing → Done. Cancelled sits outside it. */
export const TASK_STATUSES = [
  "todo",
  "in_progress",
  "in_review",
  "testing",
  "completed",
  "cancelled",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Statuses of work that is not finished. Open tasks can be overdue and can fire reminders. */
export const OPEN_STATUSES = [
  "todo",
  "in_progress",
  "in_review",
  "testing",
] as const satisfies readonly TaskStatus[];
export type OpenTaskStatus = (typeof OPEN_STATUSES)[number];

export const TASK_PRIORITIES = ["none", "low", "medium", "high", "urgent"] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const PRIORITY_RANK: Readonly<Record<TaskPriority, number>> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  urgent: 4,
};

export const RECURRENCE_FREQUENCIES = ["daily", "weekly", "monthly", "custom", "weekdays"] as const;
export type RecurrenceFrequency = (typeof RECURRENCE_FREQUENCIES)[number];

/** Weekday numbers follow JavaScript's getDay(): 0 = Sunday ... 6 = Saturday. */
export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  /** Days for "custom", weeks for "weekly", months for "monthly". Always >= 1. */
  interval: number;
  /** Used by "weekly" and "weekdays". Sorted, unique, values 0..6. */
  weekdays: number[];
  /** Future dates detached from this series by a calendar move. */
  excludedDates?: string[];
  /** Last local date an occurrence may fall on, or null for no end. */
  endDate: string | null;
}

export interface ReminderState {
  /** Minutes before the due instant at which the notification should fire. */
  offsetMinutes: number;
  /** UTC instant the reminder fires. */
  fireAt: string;
  /** UTC instant the notification was shown, or null if still pending. */
  firedAt: string | null;
}

/** What a task is about; shown as an icon instead of typed tags. */
export const TASK_CATEGORIES = [
  "work",
  "study",
  "finance",
  "health",
  "home",
  "shopping",
  "social",
  "travel",
  "other",
] as const;
export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  projectId: string | null;
  dueDate: string | null;
  /** Start time on the due date; null means an all-day task. */
  dueTime: string | null;
  /** Optional end time on the due date; only set together with dueTime and after it. */
  endTime: string | null;
  category: TaskCategory;
  startDate: string | null;
  reminder: ReminderState | null;
  recurrence: RecurrenceRule | null;
  /** The date the rule is anchored on (the first due date); needed to find later occurrences. */
  recurrenceAnchor?: string | null;
  /** Set on a calendar copy of a repeating task for a later occurrence that is not stored. */
  repeatInstance?: boolean;
  /** Read-only entry from the completion log, independent of the active series. */
  historical?: boolean;
  /** A history row for the series' latest finished occurrence: unticking it undoes that completion. */
  reopenable?: boolean;
  /** How many recurring occurrences have been completed so far. */
  occurrenceCount: number;
  tags: string[];
  /** Denormalised subtask progress for list rows. */
  subtaskTotal: number;
  subtaskCompleted: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

/** Kinds of information that can be attached to a task in its "Details" section. */
export const DETAIL_KINDS = ["info", "note", "assignment", "exam"] as const;
export type DetailKind = (typeof DETAIL_KINDS)[number];

/** Progress of an assignment or exam detail. */
export const DETAIL_STATUSES = ["todo", "inProgress", "done"] as const;
export type DetailStatus = (typeof DETAIL_STATUSES)[number];

/** Kinds that have a deadline and a progress status. */
export const TRACKED_DETAIL_KINDS: readonly DetailKind[] = ["assignment", "exam"];

/** One entry in a task's "Details" section: a piece of information, a note, an assignment... */
export interface TaskDetail {
  id: string;
  taskId: string;
  kind: DetailKind;
  title: string;
  content: string | null;
  /** Deadline; only assignments and exams have one. */
  dueDate: string | null;
  /** Progress; only assignments and exams have one, others are always "todo". */
  status: DetailStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

/** A file attached to a task. The file itself lives in the app data "attachments" folder. */
export interface Attachment {
  id: string;
  taskId: string;
  /** Original file name, shown to the user. */
  name: string;
  /** Name of the stored copy: the id plus the original extension. Empty for a link. */
  file: string;
  mime: string;
  size: number;
  /**
   * For a link instead of a copied file: a web address (https://…) or a full path to a file or
   * folder on this computer, which stays where it is.
   */
  link: string | null;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  color: string;
  icon: string;
  archived: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface MyDayEntry {
  taskId: string;
  /** Local calendar date "YYYY-MM-DD" the task was added to My Day. */
  day: string;
  sortOrder: number;
  addedAt: string;
}

export const FOCUS_KINDS = ["focus", "short_break", "long_break"] as const;
export type FocusKind = (typeof FOCUS_KINDS)[number];

export interface FocusSession {
  id: string;
  kind: FocusKind;
  plannedMs: number;
  elapsedMs: number;
  outcome: "completed" | "abandoned";
  taskId: string | null;
  startedAt: string;
  endedAt: string;
  localDay: string;
}

export const THEME_MODES = ["dark", "light", "system"] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const ACCENTS = ["lavender", "violet", "rose", "mint", "sky"] as const;
export type Accent = (typeof ACCENTS)[number];

export const SORT_MODES = ["manual", "due", "priority", "created", "title"] as const;
export type SortMode = (typeof SORT_MODES)[number];

export const START_PAGES = ["/", "/my-tasks/today", "/calendar", "/focus"] as const;
export type StartPage = (typeof START_PAGES)[number];

export const LANGUAGE_PREFERENCES = ["system", "vi", "en", "zh"] as const;
export type LanguageSetting = (typeof LANGUAGE_PREFERENCES)[number];

export interface AppSettings {
  /** Interface language; "system" follows the Windows display language. */
  language: LanguageSetting;
  themeMode: ThemeMode;
  accent: Accent;
  density: "comfortable" | "compact";
  launchAtStartup: boolean;
  minimizeToTray: boolean;
  closeToTray: boolean;
  startPage: StartPage;
  defaultPriority: TaskPriority;
  defaultSort: SortMode;
  /** 0 = Sunday, 1 = Monday. */
  weekStart: 0 | 1;
  reminderDefaultOffsetMinutes: number;
  focusDurationMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  longBreakEvery: number;
  focusNotifications: boolean;
  /** Falling snow over the whole window. */
  snowfall: boolean;
  /** Christmas artwork in the corners of the window. */
  christmasDecor: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: "system",
  themeMode: "dark",
  accent: "lavender",
  density: "comfortable",
  launchAtStartup: false,
  minimizeToTray: false,
  closeToTray: true,
  startPage: "/",
  defaultPriority: "none",
  defaultSort: "manual",
  weekStart: 1,
  reminderDefaultOffsetMinutes: 15,
  focusDurationMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  longBreakEvery: 4,
  focusNotifications: true,
  snowfall: true,
  christmasDecor: true,
};
