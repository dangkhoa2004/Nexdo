/**
 * The Nexdo data file: one JSON document holding everything the user creates.
 *
 * Shape (see docs/DATA_STORAGE.md):
 *   { format: "nexdo", version, savedAt, projects, tasks, myDay, focusSessions, completions,
 *     settings, state }
 *
 * Tasks embed their subtasks, tags, reminder and recurrence rule, so a task and everything that
 * belongs to it is one object. Dates follow the same conventions as the domain types: local
 * "YYYY-MM-DD" for calendar dates, UTC ISO strings for instants.
 */
import { z } from "zod";
import {
  DETAIL_KINDS,
  DETAIL_STATUSES,
  type DetailKind,
  type DetailStatus,
  FOCUS_KINDS,
  RECURRENCE_FREQUENCIES,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type FocusSession,
  type MyDayEntry,
  type Project,
  type RecurrenceRule,
  type ReminderState,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
} from "@/domain/types";
import type { UserProfile } from "@/domain/profile";

export const DOCUMENT_FORMAT = "nexdo";
/** Bump when the shape changes, and add a step to `upgrade()` below. */
export const DOCUMENT_VERSION = 1;

export interface StoredSubtask {
  id: string;
  title: string;
  completed: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

/** A recurrence rule plus the date its schedule is counted from. */
export interface StoredRecurrence extends RecurrenceRule {
  anchorDate: string;
}

export interface StoredTask {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  projectId: string | null;
  dueDate: string | null;
  dueTime: string | null;
  endTime: string | null;
  category: TaskCategory;
  startDate: string | null;
  recurrence: StoredRecurrence | null;
  reminder: ReminderState | null;
  occurrenceCount: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  tags: string[];
  subtasks: StoredSubtask[];
  details: StoredDetail[];
  attachments: StoredAttachment[];
}

export interface StoredTrashEntry {
  task: StoredTask;
  deletedAt: string;
}

export interface StoredDetail {
  id: string;
  kind: DetailKind;
  title: string;
  content: string | null;
  dueDate: string | null;
  status: DetailStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAttachment {
  id: string;
  name: string;
  file: string;
  mime: string;
  size: number;
  link: string | null;
  createdAt: string;
}

/** One completed occurrence. Kept when the task is deleted (taskId becomes null). */
export interface StoredCompletion {
  occurrenceDate?: string | undefined;
  /** Subtasks as they were when a recurring occurrence was finished (they reset afterwards). */
  subtasks?: { title: string; completed: boolean }[] | undefined;
  id: string;
  taskId: string | null;
  completedAt: string;
  projectId: string | null;
  localDay: string;
}

export interface NexdoDocument {
  format: typeof DOCUMENT_FORMAT;
  version: number;
  savedAt: string;
  /** Who uses this copy of Nexdo; null until first-run setup is done. */
  profile: UserProfile | null;
  projects: Project[];
  tasks: StoredTask[];
  trash: StoredTrashEntry[];
  myDay: MyDayEntry[];
  focusSessions: FocusSession[];
  completions: StoredCompletion[];
  /** User preferences by setting name (see AppSettings). */
  settings: Record<string, unknown>;
  /** Internal app state by key, stored as strings (for example the focus timer). */
  state: Record<string, string>;
}

export function emptyDocument(now: Date = new Date()): NexdoDocument {
  return {
    format: DOCUMENT_FORMAT,
    version: DOCUMENT_VERSION,
    savedAt: now.toISOString(),
    profile: null,
    projects: [],
    tasks: [],
    trash: [],
    myDay: [],
    focusSessions: [],
    completions: [],
    settings: {},
    state: {},
  };
}

// ---- validation -------------------------------------------------------------------------------

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^\d{2}:\d{2}$/);
const instant = z.string().min(1);

const subtaskSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  completed: z.boolean(),
  sortOrder: z.number(),
  createdAt: instant,
  updatedAt: instant,
});

const taskSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  description: z.string().nullable(),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  projectId: z.string().nullable(),
  dueDate: day.nullable(),
  dueTime: time.nullable(),
  // Added after the first JSON release; older files have all tasks without an end time and
  // in the "other" category.
  endTime: time.nullable().default(null),
  category: z.enum(TASK_CATEGORIES).default("other"),
  startDate: day.nullable(),
  recurrence: z
    .object({
      frequency: z.enum(RECURRENCE_FREQUENCIES),
      interval: z.number().int().min(1),
      weekdays: z.array(z.number().int().min(0).max(6)),
      endDate: day.nullable(),
      anchorDate: day,
      excludedDates: z.array(day).optional(),
    })
    .nullable(),
  reminder: z
    .object({
      offsetMinutes: z.number().int().min(0),
      fireAt: instant,
      firedAt: instant.nullable(),
    })
    .nullable(),
  occurrenceCount: z.number().int().min(0),
  sortOrder: z.number(),
  createdAt: instant,
  updatedAt: instant,
  completedAt: instant.nullable(),
  tags: z.array(z.string()),
  subtasks: z.array(subtaskSchema),
  // Added later: older files have tasks without details or attachments.
  details: z
    .array(
      z.object({
        id: z.string().min(1),
        kind: z.enum(DETAIL_KINDS),
        title: z.string(),
        content: z.string().nullable(),
        dueDate: day.nullable(),
        status: z.enum(DETAIL_STATUSES),
        sortOrder: z.number(),
        createdAt: instant,
        updatedAt: instant,
      }),
    )
    .default([]),
  attachments: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string(),
        file: z.string(),
        mime: z.string(),
        size: z.number().int().min(0),
        // Links were added after attachments; older records are all copied files.
        link: z.string().nullable().default(null),
        createdAt: instant,
      }),
    )
    .default([]),
});

const projectSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  description: z.string().nullable(),
  color: z.string(),
  icon: z.string(),
  archived: z.boolean(),
  sortOrder: z.number(),
  createdAt: instant,
  updatedAt: instant,
});

const documentSchema = z.object({
  format: z.literal(DOCUMENT_FORMAT),
  version: z.literal(DOCUMENT_VERSION),
  savedAt: instant,
  // Added after the first JSON release; files without it simply have no profile yet.
  profile: z
    .object({ name: z.string().min(1), birthDate: day })
    .nullable()
    .default(null),
  projects: z.array(projectSchema),
  tasks: z.array(taskSchema),
  trash: z.array(z.object({ task: taskSchema, deletedAt: instant })).default([]),
  myDay: z.array(z.object({ taskId: z.string(), day, sortOrder: z.number(), addedAt: instant })),
  focusSessions: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(FOCUS_KINDS),
      plannedMs: z.number(),
      elapsedMs: z.number(),
      outcome: z.enum(["completed", "abandoned"]),
      taskId: z.string().nullable(),
      startedAt: instant,
      endedAt: instant,
      localDay: day,
    }),
  ),
  completions: z.array(
    z.object({
      occurrenceDate: day.optional(),
      subtasks: z.array(z.object({ title: z.string(), completed: z.boolean() })).optional(),
      id: z.string(),
      taskId: z.string().nullable(),
      completedAt: instant,
      projectId: z.string().nullable(),
      localDay: day,
    }),
  ),
  settings: z.record(z.string(), z.unknown()),
  state: z.record(z.string(), z.string()),
});

/** The file exists but cannot be used as it is. It is never overwritten automatically. */
export class DataFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DataFileError";
  }
}

/** The file was written by a newer Nexdo. Opening it must not risk downgrading it. */
export class NewerDataFileError extends DataFileError {
  constructor(version: number) {
    super(
      `Your data file was saved by a newer version of Nexdo (format ${String(version)}). Update Nexdo to open it.`,
    );
    this.name = "NewerDataFileError";
  }
}

/** Upgrades older document shapes to DOCUMENT_VERSION. Version 1 is the first JSON format. */
function upgrade(raw: Record<string, unknown>): Record<string, unknown> {
  // Future: if (raw.version === 1) raw = { ...raw, version: 2, ... };
  return raw;
}

export function parseDocument(text: string): NexdoDocument {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new DataFileError("The data file is not valid JSON.");
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new DataFileError("The data file does not contain a Nexdo document.");
  }
  const record = raw as Record<string, unknown>;
  if (record.format !== DOCUMENT_FORMAT) {
    throw new DataFileError("The data file does not contain a Nexdo document.");
  }
  if (typeof record.version === "number" && record.version > DOCUMENT_VERSION) {
    throw new NewerDataFileError(record.version);
  }
  const result = documentSchema.safeParse(upgrade(record));
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue ? issue.path.join(".") : "unknown";
    throw new DataFileError(`The data file is damaged (problem at "${where}").`);
  }
  return result.data;
}

/** Pretty-printed so the file stays readable and diff-friendly. */
export function serializeDocument(doc: NexdoDocument): string {
  return `${JSON.stringify(doc, null, 2)}\n`;
}
