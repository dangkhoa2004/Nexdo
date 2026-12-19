import {
  advanceAfterCompletion,
  nextOccurrence,
  normalizeRule,
  occurrencesInRange,
} from "@/domain/recurrence";
import {
  addDays,
  diffInCalendarDays,
  toLocalDateString,
  localDeadlineInstant,
} from "@/domain/calendar-date";
import {
  assertTransition,
  isOpenStatus,
  validateTaskInput,
  TaskValidationError,
  MAX_TAG_LENGTH,
  type TaskInput,
} from "@/domain/task-rules";
import type {
  Attachment,
  RecurrenceRule,
  Subtask,
  Task,
  TaskDetail,
  TaskPriority,
  TaskStatus,
} from "@/domain/types";
import {
  linkDisplayName,
  parseLink,
  validateDetailInput,
  type DetailInput,
} from "@/domain/task-details";
import { NotFoundError } from "@/infrastructure/errors";
import type { DataStore } from "../storage/data-store";
import type { NexdoDocument, StoredRecurrence, StoredTask } from "../storage/document";

export interface TaskQuery {
  /**
   * Also return repeating tasks whose stored due date is before dueFrom: their later occurrences
   * can fall inside the window. The calendar expands them; other lists must not.
   */
  includeRecurring?: boolean;
  includeHistory?: boolean;
  planDay?: string;
  statuses?: readonly TaskStatus[];
  /** undefined = any project, null = Inbox (no project), string = that project. */
  projectId?: string | null;
  search?: string;
  /** Inclusive local-date bounds on due date. Tasks without a due date are excluded when set. */
  dueFrom?: string;
  dueTo?: string;
  /** Restricts to these ids. */
  ids?: readonly string[];
}

type ValidTask = ReturnType<typeof validateTaskInput>;

export class TaskRepository {
  constructor(
    private readonly store: DataStore,
    private readonly now: () => Date = () => new Date(),
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  paletteIndex() {
    return this.store.read((doc) =>
      [...doc.tasks].sort(byManualOrder).map(({ id, title, description }) => ({
        id,
        title,
        text: [title, description].join("\n").toLocaleLowerCase(),
      })),
    );
  }

  list(query: TaskQuery = {}): Promise<Task[]> {
    const needle = query.search?.trim().toLowerCase() ?? "";
    const ids = query.ids && query.ids.length > 0 ? new Set(query.ids) : null;
    const statuses = query.statuses && query.statuses.length > 0 ? new Set(query.statuses) : null;
    return Promise.resolve(
      this.store.read((doc) =>
        tasksForList(doc, query)
          .filter((t) => {
            if (statuses && !statuses.has(t.status)) return false;
            if (query.projectId === null && t.projectId !== null) return false;
            if (typeof query.projectId === "string" && t.projectId !== query.projectId)
              return false;
            if (needle) {
              const inTitle = t.title.toLowerCase().includes(needle);
              const inDescription = (t.description ?? "").toLowerCase().includes(needle);
              if (!inTitle && !inDescription) return false;
            }
            if (query.dueFrom && (t.dueDate === null || t.dueDate < query.dueFrom)) {
              const repeating = query.includeRecurring && t.recurrence !== null;
              if (!repeating) return false;
            }
            if (query.dueTo && (t.dueDate === null || t.dueDate > query.dueTo)) return false;
            if (ids && !ids.has(t.id)) return false;
            return true;
          })
          .sort(byManualOrder)
          .map((task) => ({
            ...toTask(task),
            ...(task.historical ? { historical: true } : {}),
            ...(task.reopenable ? { reopenable: true } : {}),
          })),
      ),
    );
  }

  async get(id: string): Promise<Task> {
    const task = await this.find(id);
    if (!task) throw new NotFoundError(`Task ${id} does not exist.`);
    return task;
  }

  find(id: string): Promise<Task | null> {
    return Promise.resolve(
      this.store.read((doc) => {
        if (id.startsWith(HISTORY_PREFIX)) {
          // A finished occurrence opens the live task, so its details and subtasks can be edited.
          const live = liveTaskForHistory(doc, id);
          if (live) return toTask(live);
          const entry = historyEntry(doc, id);
          return entry ? { ...toTask(entry), historical: true } : null;
        }
        const stored = doc.tasks.find((t) => t.id === id);
        return stored ? toTask(stored) : null;
      }),
    );
  }

  async create(input: TaskInput): Promise<Task> {
    const v = validateTaskInput(input);
    const stored = await this.store.mutate((doc) => {
      const task = this.buildTask(doc, v);
      doc.tasks.push(task);
      return task;
    });
    return toTask(stored);
  }

  async update(id: string, input: TaskInput): Promise<Task> {
    const v = validateTaskInput(input);
    const stored = await this.store.mutate((doc) => {
      const task = requireTask(doc, id);
      if (v.status !== task.status) assertTransition(task.status, v.status);
      requireProject(doc, v.projectId);
      const stamp = this.iso();
      // Editing a title or time must not restore detached dates or shift the series.
      const old = task.recurrence;
      const rule = v.recurrence && v.dueDate ? toStoredRule(v.recurrence, v.dueDate) : null;
      if (
        old &&
        rule &&
        task.dueDate === v.dueDate &&
        old.frequency === rule.frequency &&
        old.interval === rule.interval &&
        old.weekdays.join() === rule.weekdays.join()
      ) {
        rule.anchorDate = old.anchorDate;
        if (old.excludedDates) rule.excludedDates = old.excludedDates;
      }
      task.recurrence = rule;
      task.title = v.title;
      task.description = v.description;
      this.logStatusChange(doc, task, task.status, v.status, stamp);
      task.status = v.status;
      task.priority = v.priority;
      task.projectId = v.projectId;
      task.dueDate = v.dueDate;
      task.dueTime = v.dueTime;
      task.endTime = v.dueTime ? v.endTime : null;
      task.category = v.category;
      task.startDate = v.startDate;
      task.completedAt = v.status === "completed" ? (task.completedAt ?? stamp) : null;
      task.tags = normalizeTags(doc, v.tags, task.id);
      task.reminder =
        v.reminderOffsetMinutes !== null && v.dueDate
          ? reminderFor(v.dueDate, v.dueTime, v.reminderOffsetMinutes, task.reminder)
          : null;
      task.updatedAt = stamp;
      return task;
    });
    return toTask(stored);
  }

  /** Changes status for one task, with recurrence and completion-log semantics. */
  async setStatus(id: string, status: TaskStatus): Promise<Task> {
    const stored = await this.store.mutate((doc) => {
      if (id.startsWith(HISTORY_PREFIX) && status !== "completed") {
        return this.reopenOccurrence(doc, id);
      }
      const task = requireTask(doc, id);
      this.applyStatus(doc, task, status);
      return task;
    });
    return toTask(stored);
  }

  /**
   * Unticks the latest finished occurrence of a recurring task: its completion is removed, the
   * series goes back to that occurrence's date and its subtasks return to how they were.
   * Older occurrences cannot be reopened, since later ones were already finished after them.
   */
  private reopenOccurrence(doc: NexdoDocument, historyId: string): StoredTask {
    const entryId = historyId.slice(HISTORY_PREFIX.length);
    const index = doc.completions.findIndex((c) => c.id === entryId);
    const entry = doc.completions[index];
    const row = historyEntry(doc, historyId);
    const task = entry?.taskId ? doc.tasks.find((t) => t.id === entry.taskId) : undefined;
    if (!entry || !row || !task) throw new NotFoundError(`Task ${historyId} does not exist.`);
    const latest = doc.completions.findLastIndex((c) => c.taskId === task.id);
    if (latest !== index) {
      throw new TaskValidationError("Only the latest finished occurrence can be reopened.", {});
    }
    const stamp = this.iso();
    doc.completions.splice(index, 1);
    task.dueDate = row.dueDate;
    task.status = "todo";
    task.completedAt = null;
    task.occurrenceCount = Math.max(0, task.occurrenceCount - 1);
    task.updatedAt = stamp;
    if (task.reminder && task.dueDate) {
      task.reminder = reminderFor(task.dueDate, task.dueTime, task.reminder.offsetMinutes, null);
    }
    const snapshot = entry.subtasks ?? [];
    [...task.subtasks].sort(byManualOrder).forEach((sub, i) => {
      const was = snapshot[i];
      if (was && was.title === sub.title && sub.completed !== was.completed) {
        sub.completed = was.completed;
        sub.updatedAt = stamp;
      }
    });
    return task;
  }

  /** All tasks change or none do. */
  async bulkSetStatus(ids: readonly string[], status: TaskStatus): Promise<void> {
    await this.store.mutate((doc) => {
      for (const id of ids) this.applyStatus(doc, requireTask(doc, id), status);
    });
  }

  async duplicate(id: string): Promise<Task> {
    const stored = await this.store.mutate((doc) => {
      const source = requireTask(doc, id);
      const v = validateTaskInput({
        ...toInput(toTask(source)),
        title: `${source.title} (copy)`.slice(0, 200),
        status: "todo",
      });
      const copy = this.buildTask(doc, v);
      const stamp = copy.createdAt;
      copy.subtasks = [...source.subtasks].sort(byManualOrder).map((s, index) => ({
        id: this.newId(),
        title: s.title,
        completed: false,
        sortOrder: index,
        createdAt: stamp,
        updatedAt: stamp,
      }));
      copy.details = [...source.details].sort(byManualOrder).map((d, index) => ({
        ...d,
        id: this.newId(),
        status: "todo" as const,
        sortOrder: index,
        createdAt: stamp,
        updatedAt: stamp,
      }));
      // Attachments are not copied: the stored file belongs to the original task.
      doc.tasks.push(copy);
      return copy;
    });
    return toTask(stored);
  }

  async delete(id: string): Promise<void> {
    await this.store.mutate((doc) => {
      moveToTrash(doc, new Set([id]), this.iso());
    });
  }

  async bulkDelete(ids: readonly string[]): Promise<void> {
    await this.store.mutate((doc) => {
      moveToTrash(doc, new Set(ids), this.iso());
    });
  }

  listTrash(): Promise<{ task: Task; deletedAt: string }[]> {
    return Promise.resolve(
      this.store.read((doc) =>
        [...doc.trash]
          .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
          .map((entry) => ({ task: toTask(entry.task), deletedAt: entry.deletedAt })),
      ),
    );
  }

  async restore(id: string): Promise<void> {
    await this.store.mutate((doc) => {
      const entry = doc.trash.find((item) => item.task.id === id);
      if (!entry) throw new NotFoundError(`Task ${id} is not in the trash.`);
      const task = entry.task;
      if (task.projectId && !doc.projects.some((project) => project.id === task.projectId)) {
        task.projectId = null;
      }
      // Avoid firing a stale reminder immediately after restoring an overdue task.
      if (task.reminder && task.reminder.fireAt <= this.iso()) task.reminder.firedAt = this.iso();
      task.updatedAt = this.iso();
      doc.tasks.push(task);
      doc.trash = doc.trash.filter((item) => item.task.id !== id);
    });
  }

  async deleteForever(ids: readonly string[]): Promise<string[]> {
    return this.store.mutate((doc) => {
      const found = new Set(
        doc.trash.filter((entry) => ids.includes(entry.task.id)).map((entry) => entry.task.id),
      );
      const files = doc.trash
        .filter((entry) => found.has(entry.task.id))
        .flatMap((entry) =>
          entry.task.attachments.map((attachment) => attachment.file).filter(Boolean),
        );
      doc.trash = doc.trash.filter((entry) => !found.has(entry.task.id));
      for (const completion of doc.completions)
        if (completion.taskId && found.has(completion.taskId)) completion.taskId = null;
      for (const session of doc.focusSessions)
        if (session.taskId && found.has(session.taskId)) session.taskId = null;
      return files;
    });
  }

  async bulkMove(ids: readonly string[], projectId: string | null): Promise<void> {
    await this.store.mutate((doc) => {
      requireProject(doc, projectId);
      const stamp = this.iso();
      for (const id of ids) {
        const task = requireTask(doc, id);
        task.projectId = projectId;
        task.updatedAt = stamp;
      }
    });
  }

  async setPriority(id: string, priority: TaskPriority): Promise<void> {
    await this.store.mutate((doc) => {
      const task = requireTask(doc, id);
      task.priority = priority;
      task.updatedAt = this.iso();
    });
  }

  /** Persists manual order: the array index becomes the sort order. */
  async reorder(ids: readonly string[]): Promise<void> {
    await this.store.mutate((doc) => {
      ids.forEach((id, index) => {
        const task = doc.tasks.find((t) => t.id === id);
        if (task) task.sortOrder = index;
      });
    });
  }

  /** Move one calendar entry without changing the cadence or completing any occurrence. */
  async moveOccurrence(id: string, from: string, date: string): Promise<Task> {
    const current = await this.get(id);
    if (!current.recurrence || !isOpenStatus(current.status)) {
      return this.setDueDate(id, date);
    }
    const stored = await this.store.mutate((doc) => {
      const series = requireTask(doc, id);
      const rule = series.recurrence;
      const due = series.dueDate;
      if (
        !rule ||
        !due ||
        !isOpenStatus(series.status) ||
        from === date ||
        !occurrencesInRange(rule, rule.anchorDate, due, from, from).length
      ) {
        return series;
      }
      // Advance from the original date, never from today or the drop target.
      const next = nextOccurrence(rule, rule.anchorDate, due);
      const offset = series.reminder?.offsetMinutes ?? null;
      const startDate = series.startDate
        ? addDays(series.startDate, diffInCalendarDays(due, date))
        : null;
      const input = validateTaskInput({
        ...toInput(toTask(series)),
        dueDate: date,
        startDate,
        recurrence: null,
        status: from === due ? series.status : "todo",
      });
      if (!next) {
        // Last remaining occurrence: keep the original ID and all its attachments.
        series.recurrence = null;
        series.dueDate = date;
        series.startDate = startDate;
        series.reminder = offset === null ? null : reminderFor(date, series.dueTime, offset, null);
        series.updatedAt = this.iso();
        return series;
      }

      const moved = this.buildTask(doc, input);
      // Files stay owned by the series. Child records need independent IDs.
      moved.subtasks = series.subtasks.map((sub) => ({
        ...sub,
        id: this.newId(),
        completed: from === due && sub.completed,
      }));
      moved.details = series.details.map((detail) => ({
        ...detail,
        id: this.newId(),
        status: from === due ? detail.status : "todo",
      }));
      if (from === due) {
        series.dueDate = next;
        if (series.startDate) {
          series.startDate = addDays(series.startDate, diffInCalendarDays(due, next));
        }
        series.status = "todo";
        for (const sub of series.subtasks) sub.completed = false;
        for (const detail of series.details) detail.status = "todo";
        series.reminder = offset === null ? null : reminderFor(next, series.dueTime, offset, null);
      } else {
        rule.excludedDates = [...(rule.excludedDates ?? []), from];
      }
      series.updatedAt = moved.createdAt;
      doc.tasks.push(moved);
      return moved;
    });
    return toTask(stored);
  }

  async setDueDate(id: string, dueDate: string | null): Promise<Task> {
    const task = await this.get(id);
    if (dueDate === null) {
      return this.update(id, {
        ...toInput(task),
        dueDate: null,
        dueTime: null,
        endTime: null,
        reminderOffsetMinutes: null,
        recurrence: null,
      });
    }
    // A start date that would now fall after the due date moves along by the same number of days.
    let startDate = task.startDate;
    if (startDate && task.dueDate && startDate > dueDate) {
      startDate = addDays(startDate, diffInCalendarDays(task.dueDate, dueDate));
    }
    return this.update(id, { ...toInput(task), dueDate, startDate });
  }

  // ---- subtasks -------------------------------------------------------------------------------

  listSubtasks(taskId: string): Promise<Subtask[]> {
    return Promise.resolve(
      this.store.read((doc) => {
        const task = taskId.startsWith(HISTORY_PREFIX)
          ? (liveTaskForHistory(doc, taskId) ?? historyEntry(doc, taskId))
          : doc.tasks.find((t) => t.id === taskId);
        if (!task) return [];
        return [...task.subtasks].sort(byManualOrder).map((s) => ({ ...s, taskId }));
      }),
    );
  }

  async addSubtask(taskId: string, title: string): Promise<Subtask> {
    const clean = normalizeSubtaskTitle(title);
    return this.store.mutate((doc) => {
      const task = requireTask(doc, taskId);
      const stamp = this.iso();
      const subtask = {
        id: this.newId(),
        title: clean,
        completed: false,
        sortOrder: task.subtasks.reduce((max, s) => Math.max(max, s.sortOrder), -1) + 1,
        createdAt: stamp,
        updatedAt: stamp,
      };
      task.subtasks.push(subtask);
      return { ...subtask, taskId };
    });
  }

  async renameSubtask(id: string, title: string): Promise<void> {
    const clean = normalizeSubtaskTitle(title);
    await this.store.mutate((doc) => {
      const sub = requireSubtask(doc, id);
      sub.title = clean;
      sub.updatedAt = this.iso();
    });
  }

  async setSubtaskCompleted(id: string, completed: boolean): Promise<void> {
    await this.store.mutate((doc) => {
      const sub = requireSubtask(doc, id);
      sub.completed = completed;
      sub.updatedAt = this.iso();
    });
  }

  async deleteSubtask(id: string): Promise<void> {
    await this.store.mutate((doc) => {
      for (const task of doc.tasks) {
        task.subtasks = task.subtasks.filter((s) => s.id !== id);
      }
    });
  }

  async reorderSubtasks(ids: readonly string[]): Promise<void> {
    await this.store.mutate((doc) => {
      ids.forEach((id, index) => {
        const sub = findSubtask(doc, id);
        if (sub) sub.sortOrder = index;
      });
    });
  }

  // ---- details --------------------------------------------------------------------------------

  listDetails(taskId: string): Promise<TaskDetail[]> {
    return Promise.resolve(
      this.store.read((doc) => {
        const task = doc.tasks.find((t) => t.id === taskId);
        if (!task) return [];
        return [...task.details].sort(byManualOrder).map((d) => ({ ...d, taskId }));
      }),
    );
  }

  async addDetail(taskId: string, input: DetailInput): Promise<TaskDetail> {
    const v = validateDetailInput(input);
    return this.store.mutate((doc) => {
      const task = requireTask(doc, taskId);
      const stamp = this.iso();
      const detail = {
        id: this.newId(),
        ...v,
        sortOrder: task.details.reduce((max, d) => Math.max(max, d.sortOrder), -1) + 1,
        createdAt: stamp,
        updatedAt: stamp,
      };
      task.details.push(detail);
      task.updatedAt = stamp;
      return { ...detail, taskId };
    });
  }

  async updateDetail(id: string, input: DetailInput): Promise<void> {
    const v = validateDetailInput(input);
    await this.store.mutate((doc) => {
      const { task, detail } = requireDetail(doc, id);
      Object.assign(detail, v, { updatedAt: this.iso() });
      task.updatedAt = detail.updatedAt;
    });
  }

  async deleteDetail(id: string): Promise<void> {
    await this.store.mutate((doc) => {
      for (const task of doc.tasks) {
        task.details = task.details.filter((d) => d.id !== id);
      }
    });
  }

  // ---- attachments ----------------------------------------------------------------------------

  listAttachments(taskId: string): Promise<Attachment[]> {
    return Promise.resolve(
      this.store.read((doc) => {
        const task = doc.tasks.find((t) => t.id === taskId);
        if (!task) return [];
        return [...task.attachments]
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .map((a) => ({ ...a, taskId }));
      }),
    );
  }

  /** Records a file that was already copied into the attachments folder. */
  async addAttachment(
    taskId: string,
    file: { id: string; name: string; file: string; mime: string; size: number },
  ): Promise<Attachment> {
    const name = file.name.trim().slice(0, 255) || "file";
    return this.store.mutate((doc) => {
      const task = requireTask(doc, taskId);
      const stamp = this.iso();
      const attachment = {
        id: file.id,
        name,
        file: file.file,
        mime: file.mime.slice(0, 100),
        size: file.size,
        link: null,
        createdAt: stamp,
      };
      task.attachments.push(attachment);
      task.updatedAt = stamp;
      return { ...attachment, taskId };
    });
  }

  /** Records a link to a web page or to a file or folder that stays where it is. */
  async addLink(taskId: string, text: string, name: string | null): Promise<Attachment> {
    const link = parseLink(text);
    if (!link) {
      throw new TaskValidationError("The link is not valid.", {
        link: "Enter a web address (https://…) or a full path such as D:\\Documents\\file.pdf.",
      });
    }
    const label = (name?.trim() || linkDisplayName(link)).slice(0, 255);
    return this.store.mutate((doc) => {
      const task = requireTask(doc, taskId);
      const stamp = this.iso();
      const attachment = {
        id: this.newId(),
        name: label,
        file: "",
        mime: link.kind === "web" ? "text/uri-list" : "inode/path",
        size: 0,
        link: link.target,
        createdAt: stamp,
      };
      task.attachments.push(attachment);
      task.updatedAt = stamp;
      return { ...attachment, taskId };
    });
  }

  /** Removes the record and returns the stored file name, so the caller can delete the file. */
  async removeAttachment(id: string): Promise<string | null> {
    return this.store.mutate((doc) => {
      for (const task of doc.tasks) {
        const found = task.attachments.find((a) => a.id === id);
        if (found) {
          task.attachments = task.attachments.filter((a) => a.id !== id);
          return found.file || null;
        }
      }
      return null;
    });
  }

  /** Stored file names of every attachment that still belongs to a task. */
  attachmentFiles(): string[] {
    return this.store.read((doc) =>
      [...doc.tasks, ...doc.trash.map((entry) => entry.task)].flatMap((t) =>
        t.attachments.filter((a) => a.file !== "").map((a) => a.file),
      ),
    );
  }

  // ---- reminders ------------------------------------------------------------------------------

  /** Find due notifications and the next deadline in one pass. */
  reminderSchedule(nowIso: string) {
    return this.store.read((doc) => {
      const due: { taskId: string; title: string; fireAt: string }[] = [];
      let next: string | null = null;
      for (const task of doc.tasks) {
        const reminder = task.reminder;
        if (!reminder || reminder.firedAt !== null || !isOpenStatus(task.status)) continue;
        const { fireAt } = reminder;
        if (fireAt <= nowIso) due.push({ taskId: task.id, title: task.title, fireAt });
        else if (next === null || fireAt < next) next = fireAt;
      }
      due.sort((a, b) => a.fireAt.localeCompare(b.fireAt));
      return { due, next };
    });
  }

  async markReminderFired(taskId: string): Promise<void> {
    await this.store.mutate((doc) => {
      const task = doc.tasks.find((t) => t.id === taskId);
      if (task?.reminder) task.reminder.firedAt = this.iso();
    });
  }

  /**
   * Re-derives fire times from due dates. Needed after a time-zone or DST change, because the
   * stored instant was computed in the zone that was active when the task was saved.
   */
  async recalculateReminders(): Promise<number> {
    const stale = this.store.read(
      (doc) =>
        doc.tasks.filter(
          (t) =>
            t.reminder !== null &&
            t.dueDate !== null &&
            reminderFireAt(t.dueDate, t.dueTime, t.reminder.offsetMinutes) !== t.reminder.fireAt,
        ).length,
    );
    if (stale === 0) return 0;
    await this.store.mutate((doc) => {
      for (const t of doc.tasks) {
        if (!t.reminder || !t.dueDate) continue;
        const fireAt = reminderFireAt(t.dueDate, t.dueTime, t.reminder.offsetMinutes);
        if (fireAt !== t.reminder.fireAt) t.reminder = { ...t.reminder, fireAt, firedAt: null };
      }
    });
    return stale;
  }

  // ---- internals ------------------------------------------------------------------------------

  private buildTask(doc: NexdoDocument, v: ValidTask): StoredTask {
    requireProject(doc, v.projectId);
    const stamp = this.iso();
    const id = this.newId();
    return {
      id,
      title: v.title,
      description: v.description,
      status: v.status,
      priority: v.priority,
      projectId: v.projectId,
      dueDate: v.dueDate,
      dueTime: v.dueTime,
      endTime: v.dueTime ? v.endTime : null,
      category: v.category,
      startDate: v.startDate,
      recurrence: v.recurrence && v.dueDate ? toStoredRule(v.recurrence, v.dueDate) : null,
      reminder:
        v.reminderOffsetMinutes !== null && v.dueDate
          ? reminderFor(v.dueDate, v.dueTime, v.reminderOffsetMinutes, null)
          : null,
      occurrenceCount: 0,
      sortOrder: doc.tasks.reduce((max, t) => Math.max(max, t.sortOrder), -1) + 1,
      createdAt: stamp,
      updatedAt: stamp,
      completedAt: v.status === "completed" ? stamp : null,
      tags: normalizeTags(doc, v.tags, id),
      subtasks: [],
      details: [],
      attachments: [],
    };
  }

  /** Moves one task to `status`, including recurrence handling and the completion log. */
  private applyStatus(doc: NexdoDocument, task: StoredTask, status: TaskStatus): void {
    const stamp = this.iso();
    const today = toLocalDateString(this.now());

    if (status === "completed" && task.recurrence && task.dueDate && task.status !== "completed") {
      const { nextDueDate } = advanceAfterCompletion(
        ruleOf(task.recurrence),
        task.recurrence.anchorDate,
        task.dueDate,
        today,
      );
      doc.completions.push({
        ...this.completion(task, stamp, today),
        ...(nextDueDate ? { occurrenceDate: task.dueDate } : {}),
        ...(task.subtasks.length > 0
          ? {
              subtasks: [...task.subtasks]
                .sort(byManualOrder)
                .map((s) => ({ title: s.title, completed: s.completed })),
            }
          : {}),
      });
      for (const sub of task.subtasks) {
        sub.completed = false;
        sub.updatedAt = stamp;
      }
      task.occurrenceCount += 1;
      task.updatedAt = stamp;
      if (nextDueDate === null) {
        task.status = "completed";
        task.completedAt = stamp;
        task.reminder = null;
      } else {
        task.status = "todo";
        task.completedAt = null;
        task.dueDate = nextDueDate;
        if (task.reminder) {
          task.reminder = reminderFor(nextDueDate, task.dueTime, task.reminder.offsetMinutes, null);
        }
      }
      return;
    }

    if (status === task.status) return;
    assertTransition(task.status, status);
    this.logStatusChange(doc, task, task.status, status, stamp);
    task.status = status;
    task.completedAt = status === "completed" ? stamp : null;
    task.updatedAt = stamp;
  }

  /**
   * Keeps the completion history (used by statistics) in step with a status change: finishing a
   * task adds an entry, and taking it back out of Done removes that entry again, so a box ticked
   * by mistake and unticked is not counted.
   */
  private logStatusChange(
    doc: NexdoDocument,
    task: StoredTask,
    from: TaskStatus,
    to: TaskStatus,
    stamp: string,
  ): void {
    if (from === to) return;
    if (to === "completed") {
      doc.completions.push(this.completion(task, stamp, toLocalDateString(this.now())));
    } else if (from === "completed") {
      const last = doc.completions.findLastIndex((c) => c.taskId === task.id);
      if (last >= 0) doc.completions.splice(last, 1);
    }
  }

  /**
   * Removes completion entries left by older versions, which kept an entry when a task was taken
   * back out of Done: one-off tasks that are not done have none, and a done one has one.
   * Recurring tasks keep every entry (each is a finished occurrence).
   */
  async repairCompletionLog(): Promise<number> {
    const stale = this.store.read((doc) => staleCompletions(doc));
    if (stale.size === 0) return 0;
    await this.store.mutate((doc) => {
      const ids = staleCompletions(doc);
      doc.completions = doc.completions.filter((c) => !ids.has(c.id));
    });
    return stale.size;
  }

  private completion(task: StoredTask, stamp: string, today: string) {
    return {
      id: this.newId(),
      taskId: task.id,
      completedAt: stamp,
      projectId: task.projectId,
      localDay: today,
    };
  }

  private iso(): string {
    return this.now().toISOString();
  }
}

// ---- helpers ----------------------------------------------------------------------------------

function staleCompletions(doc: Readonly<NexdoDocument>): Set<string> {
  const tasks = new Map(doc.tasks.map((t) => [t.id, t] as const));
  const stale = new Set<string>();
  const kept = new Set<string>();
  // Newest first, so a done one-off task keeps its latest entry.
  for (const c of [...doc.completions].reverse()) {
    const task = c.taskId === null ? undefined : tasks.get(c.taskId);
    if (!task || task.recurrence) continue;
    if (task.status !== "completed" || kept.has(task.id)) stale.add(c.id);
    else kept.add(task.id);
  }
  return stale;
}

function byManualOrder(
  a: { sortOrder: number; createdAt: string },
  b: { sortOrder: number; createdAt: string },
): number {
  return a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt);
}

function compareTagNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

function tasksForList(
  doc: NexdoDocument,
  query: TaskQuery,
): (StoredTask & { historical?: boolean; reopenable?: boolean })[] {
  if (!query.includeHistory && !query.planDay) return doc.tasks;
  const pinned = new Set(doc.myDay.filter((e) => e.day === query.planDay).map((e) => e.taskId));
  const tasks = new Map<string, StoredTask & { historical?: boolean }>(
    doc.tasks.map((task) => [task.id, task]),
  );
  const history: (StoredTask & { historical: true; reopenable?: boolean })[] = [];
  const previous = new Map<string, string>();
  const latestEntry = new Map<string, string>();
  for (const entry of doc.completions) if (entry.taskId) latestEntry.set(entry.taskId, entry.id);
  for (const entry of doc.completions) {
    const task = entry.taskId && tasks.get(entry.taskId);
    if (!task) continue;
    let day = entry.occurrenceDate;
    if (!day && task.status === "completed" && task.completedAt === entry.completedAt) continue;
    // Older files only recorded when the user checked the box. Replay the schedule
    // from its anchor, including any missed dates skipped on late completion.
    if (!day && task.recurrence && task.occurrenceCount && task.dueDate) {
      const anchor = task.recurrence.anchorDate;
      day = previous.get(task.id) ?? anchor;
      if (day >= task.dueDate) continue;
      const { nextDueDate } = advanceAfterCompletion(
        ruleOf(task.recurrence),
        anchor,
        day,
        entry.localDay,
      );
      previous.set(task.id, nextDueDate ?? task.dueDate);
    }
    if (!day) continue;
    // Keep the pinned row tied to the occurrence finished today as the series advances.
    if (query.planDay && pinned.has(task.id) && entry.localDay === query.planDay) {
      tasks.set(task.id, {
        ...task,
        dueDate: day,
        status: "completed",
        completedAt: entry.completedAt,
        recurrence: null,
        reminder: null,
        historical: true,
      });
      continue;
    }
    if (query.planDay && day !== query.planDay) continue;
    history.push({
      ...task,
      id: `${HISTORY_PREFIX}${entry.id}`,
      historical: true,
      ...(latestEntry.get(task.id) === entry.id ? { reopenable: true } : {}),
      dueDate: day,
      status: "completed",
      completedAt: entry.completedAt,
      recurrence: null,
      reminder: null,
      subtasks: (entry.subtasks ?? []).map((s, i) => ({
        id: `${entry.id}-${String(i)}`,
        title: s.title,
        completed: s.completed,
        sortOrder: i,
        createdAt: entry.completedAt,
        updatedAt: entry.completedAt,
      })),
      details: [],
      attachments: [],
    });
  }
  return [...tasks.values(), ...history];
}

/** Ids of read-only rows built from the completion log. */
const HISTORY_PREFIX = "history-";

/** The read-only row for one finished occurrence, as the history lists show it. */
function historyEntry(doc: NexdoDocument, id: string): StoredTask | null {
  return tasksForList(doc, { includeHistory: true }).find((t) => t.id === id) ?? null;
}

/** The live task a finished occurrence belongs to, or null when that task was deleted. */
function liveTaskForHistory(doc: NexdoDocument, historyId: string): StoredTask | null {
  const entry = doc.completions.find((c) => c.id === historyId.slice(HISTORY_PREFIX.length));
  if (!entry?.taskId) return null;
  return doc.tasks.find((t) => t.id === entry.taskId) ?? null;
}

function toTask(t: StoredTask): Task {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    status: t.status,
    priority: t.priority,
    projectId: t.projectId,
    dueDate: t.dueDate,
    dueTime: t.dueTime,
    endTime: t.endTime,
    category: t.category,
    startDate: t.startDate,
    reminder: t.reminder ? { ...t.reminder } : null,
    recurrence: t.recurrence ? ruleOf(t.recurrence) : null,
    recurrenceAnchor: t.recurrence?.anchorDate ?? null,
    occurrenceCount: t.occurrenceCount,
    tags: [...t.tags].sort(compareTagNames),
    subtaskTotal: t.subtasks.length,
    subtaskCompleted: t.subtasks.filter((s) => s.completed).length,
    sortOrder: t.sortOrder,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    completedAt: t.completedAt,
  };
}

function ruleOf(r: StoredRecurrence) {
  return normalizeRule({
    frequency: r.frequency,
    interval: r.interval,
    weekdays: r.weekdays,
    ...(r.excludedDates ? { excludedDates: [...r.excludedDates] } : {}),
    endDate: r.endDate,
  });
}

function toStoredRule(rule: RecurrenceRule, anchorDate: string): StoredRecurrence {
  return { ...normalizeRule(rule), anchorDate };
}

function toInput(task: Task): TaskInput {
  return {
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    projectId: task.projectId,
    dueDate: task.dueDate,
    dueTime: task.dueTime,
    endTime: task.endTime,
    category: task.category,
    startDate: task.startDate,
    reminderOffsetMinutes: task.reminder?.offsetMinutes ?? null,
    recurrence: task.recurrence,
    tags: task.tags,
  };
}

function requireTask(doc: NexdoDocument, id: string): StoredTask {
  const task = doc.tasks.find((t) => t.id === id);
  if (!task) throw new NotFoundError(`Task ${id} does not exist.`);
  return task;
}

/** A task may only point at a project that exists (null means the Inbox). */
function requireProject(doc: NexdoDocument, projectId: string | null): void {
  if (projectId !== null && !doc.projects.some((p) => p.id === projectId)) {
    throw new NotFoundError(`Project ${projectId} does not exist.`);
  }
}

function findSubtask(doc: NexdoDocument, id: string) {
  for (const task of doc.tasks) {
    const sub = task.subtasks.find((s) => s.id === id);
    if (sub) return sub;
  }
  return undefined;
}

function requireDetail(doc: NexdoDocument, id: string) {
  for (const task of doc.tasks) {
    const detail = task.details.find((d) => d.id === id);
    if (detail) return { task, detail };
  }
  throw new NotFoundError(`Detail ${id} does not exist.`);
}

function requireSubtask(doc: NexdoDocument, id: string) {
  const sub = findSubtask(doc, id);
  if (!sub) throw new NotFoundError(`Subtask ${id} does not exist.`);
  return sub;
}

/**
 * Removes tasks and everything that belongs to them (subtasks, tags, reminder, rule, My Day
 * entries). History is kept: completions and focus sessions lose their task link instead.
 */
function moveToTrash(doc: NexdoDocument, ids: ReadonlySet<string>, deletedAt: string): void {
  for (const task of doc.tasks) if (ids.has(task.id)) doc.trash.push({ task, deletedAt });
  doc.tasks = doc.tasks.filter((t) => !ids.has(t.id));
  doc.myDay = doc.myDay.filter((e) => !ids.has(e.taskId));
}

/**
 * Tags are unique per task ignoring case, and share their spelling across tasks: a tag that
 * already exists elsewhere keeps the spelling it was first saved with.
 */
function normalizeTags(doc: NexdoDocument, tags: readonly string[], ownerId: string): string[] {
  const known = new Map<string, string>();
  for (const t of doc.tasks) {
    if (t.id === ownerId) continue;
    for (const name of t.tags)
      if (!known.has(name.toLowerCase())) known.set(name.toLowerCase(), name);
  }
  const result = new Map<string, string>();
  for (const raw of tags) {
    const name = raw.trim();
    if (name.length === 0 || name.length > MAX_TAG_LENGTH) continue;
    const key = name.toLowerCase();
    if (!result.has(key)) result.set(key, known.get(key) ?? name);
  }
  return [...result.values()].sort(compareTagNames);
}

/** Local deadline converted to the UTC fire instant, honouring the offset. */
export function reminderFireAt(
  dueDate: string,
  dueTime: string | null,
  offsetMinutes: number,
): string {
  const deadline = localDeadlineInstant(dueDate, dueTime);
  return new Date(deadline.getTime() - offsetMinutes * 60_000).toISOString();
}

/**
 * Keeps the "already shown" marker only when the fire time is unchanged, so editing other fields
 * never causes a duplicate notification, while a moved deadline notifies again.
 */
function reminderFor(
  dueDate: string,
  dueTime: string | null,
  offsetMinutes: number,
  previous: { fireAt: string; firedAt: string | null } | null,
) {
  const fireAt = reminderFireAt(dueDate, dueTime, offsetMinutes);
  return {
    offsetMinutes,
    fireAt,
    firedAt: previous?.fireAt === fireAt ? previous.firedAt : null,
  };
}

function normalizeSubtaskTitle(title: string): string {
  const clean = title.trim();
  if (clean.length === 0) throw new RangeError("A subtask needs a title.");
  if (clean.length > 200) throw new RangeError("A subtask title must be 200 characters or fewer.");
  return clean;
}
