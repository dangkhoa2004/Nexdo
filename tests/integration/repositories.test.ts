import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createRepositories, type Repositories } from "@/infrastructure/container";
import { DataStore, StorageError } from "@/infrastructure/storage/data-store";
import {
  DataFileError,
  DOCUMENT_VERSION,
  NewerDataFileError,
  emptyDocument,
  serializeDocument,
} from "@/infrastructure/storage/document";
import { TaskValidationError, type TaskInput } from "@/domain/task-rules";
import { DEFAULT_SETTINGS } from "@/domain/types";
import { MemoryDataFile, openMemoryStore } from "../support/memory-data-file";

const NOW = new Date(2026, 2, 10, 9, 30, 0); // local 10 Mar 2026 09:30

function input(over: Partial<TaskInput> = {}): TaskInput {
  return {
    title: "Task",
    description: null,
    status: "todo",
    priority: "none",
    projectId: null,
    dueDate: null,
    dueTime: null,
    startDate: null,
    reminderOffsetMinutes: null,
    recurrence: null,
    tags: [],
    ...over,
  };
}

describe("data file", () => {
  it("creates an empty document on first open", async () => {
    const { file } = await openMemoryStore();
    const doc = file.saved();
    expect(doc.version).toBe(DOCUMENT_VERSION);
    expect(doc.tasks).toEqual([]);
  });

  it("persists everything: reopening the file restores the same data", async () => {
    const { file, store } = await openMemoryStore(undefined, () => NOW);
    const repos = createRepositories(store, () => NOW);
    const project = await repos.projects.create({
      name: "Work",
      description: null,
      color: "#AEA7F0",
      icon: "folder",
    });
    const task = await repos.tasks.create(
      input({
        title: "Ship release",
        status: "in_review",
        projectId: project.id,
        dueDate: "2026-03-12",
        dueTime: "09:00",
        reminderOffsetMinutes: 15,
        recurrence: { frequency: "daily", interval: 1, weekdays: [], endDate: null },
        tags: ["release"],
      }),
    );
    await repos.tasks.addSubtask(task.id, "Write notes");
    await repos.myDay.add(task.id, "2026-03-10");
    await repos.settings.save({ accent: "mint" });
    await repos.settings.setRaw("focus.timer", '{"x":1}');

    const reopened = createRepositories((await openMemoryStore(file)).store, () => NOW);
    expect(await reopened.tasks.get(task.id)).toEqual(await repos.tasks.get(task.id));
    expect(await reopened.tasks.listSubtasks(task.id)).toHaveLength(1);
    expect(await reopened.projects.list()).toHaveLength(1);
    expect(await reopened.myDay.entriesFor("2026-03-10")).toHaveLength(1);
    expect((await reopened.settings.load()).accent).toBe("mint");
    expect(await reopened.settings.getRaw("focus.timer")).toBe('{"x":1}');
  });

  it("a failed save changes nothing in memory and reports a StorageError", async () => {
    const { file, store } = await openMemoryStore();
    const repos = createRepositories(store, () => NOW);
    await repos.tasks.create(input({ title: "kept" }));
    file.failNextWrite = true;
    await expect(repos.tasks.create(input({ title: "lost" }))).rejects.toBeInstanceOf(StorageError);
    expect((await repos.tasks.list()).map((t) => t.title)).toEqual(["kept"]);
    expect(file.saved().tasks.map((t) => t.title)).toEqual(["kept"]);
  });

  it("invalid input is rejected without writing the file", async () => {
    const { file, store } = await openMemoryStore();
    const repos = createRepositories(store, () => NOW);
    const writes = file.writes;
    await expect(repos.tasks.create(input({ title: "" }))).rejects.toBeInstanceOf(
      TaskValidationError,
    );
    expect(file.writes).toBe(writes);
  });

  it("runs concurrent changes one after another without losing any", async () => {
    const { file, store } = await openMemoryStore();
    const repos = createRepositories(store, () => NOW);
    await Promise.all(["a", "b", "c", "d"].map((title) => repos.tasks.create(input({ title }))));
    expect(
      file
        .saved()
        .tasks.map((t) => t.title)
        .sort(),
    ).toEqual(["a", "b", "c", "d"]);
  });

  it("restores the previous save when the file is unreadable, keeping the bad file", async () => {
    const { file, store } = await openMemoryStore();
    await createRepositories(store, () => NOW).tasks.create(input({ title: "safe" }));
    file.backup = file.main; // previous save
    file.main = "{ truncated";

    const result = await DataStore.open(file);
    expect(result.recoveredFrom).toBe("nexdo-data.unreadable-test.json");
    expect(file.quarantined).toEqual(["{ truncated"]);
    const repos = createRepositories(result.store, () => NOW);
    expect((await repos.tasks.list()).map((t) => t.title)).toEqual(["safe"]);
  });

  it("refuses to open an unreadable file without a usable backup, and touches nothing", async () => {
    const file = new MemoryDataFile();
    file.main = "{ truncated";
    await expect(DataStore.open(file)).rejects.toBeInstanceOf(DataFileError);
    expect(file.main).toBe("{ truncated");
    expect(file.writes).toBe(0);
  });

  it("refuses a file written by a newer Nexdo, and touches nothing", async () => {
    const file = new MemoryDataFile();
    file.main = serializeDocument({ ...emptyDocument(), version: DOCUMENT_VERSION + 1 });
    file.backup = serializeDocument(emptyDocument());
    await expect(DataStore.open(file)).rejects.toBeInstanceOf(NewerDataFileError);
    expect(file.writes).toBe(0);
    expect(file.quarantined).toEqual([]);
  });

  it("stores the profile and opens files saved before profiles existed", async () => {
    const { file, store } = await openMemoryStore(undefined, () => NOW);
    const repos = createRepositories(store, () => NOW);
    expect(await repos.profile.get()).toBeNull();
    await repos.profile.save({ name: " Khoa ", birthDate: "2004-05-20" });
    expect(file.saved().profile).toEqual({ name: "Khoa", birthDate: "2004-05-20" });

    const legacy = new MemoryDataFile();
    const withoutProfile: Record<string, unknown> = { ...emptyDocument() };
    delete withoutProfile.profile;
    delete withoutProfile.trash;
    legacy.main = JSON.stringify(withoutProfile);
    const opened = createRepositories((await DataStore.open(legacy)).store, () => NOW);
    expect(await opened.profile.get()).toBeNull();
    expect(await opened.tasks.listTrash()).toEqual([]);
  });

  it("opens tasks saved before end times and categories existed", async () => {
    const legacy = new MemoryDataFile();
    const { store } = await openMemoryStore(legacy, () => NOW);
    const repos = createRepositories(store, () => NOW);
    await repos.tasks.create(input({ title: "Old task", dueDate: "2026-03-12", dueTime: "08:00" }));
    const doc = JSON.parse(legacy.main ?? "{}") as { tasks: Record<string, unknown>[] };
    for (const task of doc.tasks) {
      delete task.endTime;
      delete task.category;
      delete task.details;
      delete task.attachments;
    }
    legacy.main = JSON.stringify(doc);
    const reopened = createRepositories((await DataStore.open(legacy)).store, () => NOW);
    const [task] = await reopened.tasks.list();
    expect(task).toMatchObject({ title: "Old task", endTime: null, category: "other" });
    expect(await reopened.tasks.listDetails(task?.id ?? "")).toEqual([]);
    expect(await reopened.tasks.listAttachments(task?.id ?? "")).toEqual([]);
  });

  it("rejects a document with invalid values instead of loading bad data", async () => {
    const file = new MemoryDataFile();
    const doc = emptyDocument();
    file.main = JSON.stringify({ ...doc, tasks: [{ id: "x", status: "bogus" }] });
    await expect(DataStore.open(file)).rejects.toThrow(/damaged/);
  });
});

describe("repositories", () => {
  let db: MemoryDataFile;
  let store: DataStore;
  let repos: Repositories;
  let clock: Date;

  beforeEach(async () => {
    clock = NOW;
    ({ file: db, store } = await openMemoryStore(undefined, () => clock));
    repos = createRepositories(store, () => clock);
  });
  afterEach(() => {
    clock = NOW;
  });

  describe("tasks CRUD and validation", () => {
    it("creates, reads and updates a task with tags", async () => {
      const created = await repos.tasks.create(
        input({ title: "  Buy milk ", tags: ["home", "Home", "errand"] }),
      );
      expect(created.title).toBe("Buy milk");
      expect(created.tags.sort()).toEqual(["errand", "home"]);

      const updated = await repos.tasks.update(
        created.id,
        input({ title: "Buy oat milk", tags: ["home"] }),
      );
      expect(updated.title).toBe("Buy oat milk");
      expect(updated.tags).toEqual(["home"]);
      expect(updated.createdAt).toBe(created.createdAt);
    });

    it("stores the time range and category, and clears the end time with the start time", async () => {
      const created = await repos.tasks.create(
        input({ dueDate: "2026-03-12", dueTime: "19:30", endTime: "21:00", category: "study" }),
      );
      expect(created).toMatchObject({ dueTime: "19:30", endTime: "21:00", category: "study" });
      const copy = await repos.tasks.duplicate(created.id);
      expect(copy).toMatchObject({ endTime: "21:00", category: "study" });

      const allDay = await repos.tasks.update(
        created.id,
        input({ dueDate: "2026-03-12", category: "study" }),
      );
      expect(allDay).toMatchObject({ dueTime: null, endTime: null, category: "study" });
    });

    it("rejects invalid input before touching the database", async () => {
      await expect(repos.tasks.create(input({ title: "" }))).rejects.toBeInstanceOf(
        TaskValidationError,
      );
      expect(await repos.tasks.list()).toHaveLength(0);
    });

    it("persists dates as local calendar values and stores timestamps as UTC", async () => {
      const t = await repos.tasks.create(input({ dueDate: "2026-03-10", dueTime: "17:00" }));
      expect(t.dueDate).toBe("2026-03-10");
      expect(t.dueTime).toBe("17:00");
      expect(t.createdAt.endsWith("Z")).toBe(true);
    });

    it("searches titles and descriptions and escapes LIKE wildcards", async () => {
      await repos.tasks.create(input({ title: "100% done" }));
      await repos.tasks.create(input({ title: "other", description: "contains report" }));
      await repos.tasks.create(input({ title: "unrelated" }));
      expect((await repos.tasks.list({ search: "100%" })).map((t) => t.title)).toEqual([
        "100% done",
      ]);
      expect((await repos.tasks.list({ search: "report" })).map((t) => t.title)).toEqual(["other"]);
      expect(await repos.tasks.list({ search: "_" })).toHaveLength(0);
    });

    it("duplicates a task without its completion state", async () => {
      const src = await repos.tasks.create(
        input({ title: "Plan", tags: ["x"], dueDate: "2026-03-12" }),
      );
      await repos.tasks.addSubtask(src.id, "step one");
      const copy = await repos.tasks.duplicate(src.id);
      expect(copy.id).not.toBe(src.id);
      expect(copy.title).toBe("Plan (copy)");
      expect(copy.tags).toEqual(["x"]);
      expect((await repos.tasks.listSubtasks(copy.id)).map((s) => s.title)).toEqual(["step one"]);
    });

    it("bulk delete and bulk move are atomic and filterable", async () => {
      const p = await repos.projects.create({
        name: "Work",
        description: null,
        color: "#AEA7F0",
        icon: "folder",
      });
      const a = await repos.tasks.create(input({ title: "a" }));
      const b = await repos.tasks.create(input({ title: "b" }));
      await repos.tasks.bulkMove([a.id, b.id], p.id);
      expect(await repos.tasks.list({ projectId: p.id })).toHaveLength(2);
      await repos.tasks.bulkDelete([a.id, b.id]);
      expect(await repos.tasks.list()).toHaveLength(0);
    });
  });

  describe("completion, reopen and recurrence", () => {
    it("completing and reopening sets and clears completed_at", async () => {
      const t = await repos.tasks.create(input());
      const done = await repos.tasks.setStatus(t.id, "completed");
      expect(done.completedAt).toBe(NOW.toISOString());
      const reopened = await repos.tasks.setStatus(t.id, "todo");
      expect(reopened.completedAt).toBeNull();
    });

    it("rejects an invalid transition and leaves the task unchanged", async () => {
      const t = await repos.tasks.create(input({ status: "cancelled" }));
      await expect(repos.tasks.setStatus(t.id, "completed")).rejects.toThrow(/Cannot change/);
      expect((await repos.tasks.get(t.id)).status).toBe("cancelled");
    });

    it("completing a recurring occurrence advances the due date and keeps the task open", async () => {
      const t = await repos.tasks.create(
        input({
          dueDate: "2026-03-10",
          recurrence: { frequency: "daily", interval: 1, weekdays: [], endDate: null },
        }),
      );
      const next = await repos.tasks.setStatus(t.id, "completed");
      expect(next.status).toBe("todo");
      expect(next.dueDate).toBe("2026-03-11");
      expect(next.occurrenceCount).toBe(1);
      expect(next.completedAt).toBeNull();
      expect(
        await repos.stats.completionCounts(
          "2026-03-10T00:00:00.000Z",
          "2026-03-01T00:00:00.000Z",
          "2026-03-01T00:00:00.000Z",
        ),
      ).toMatchObject({ month: 1 });
    });

    it("a finished recurrence (end date passed) completes the task for good", async () => {
      const t = await repos.tasks.create(
        input({
          dueDate: "2026-03-10",
          recurrence: { frequency: "daily", interval: 1, weekdays: [], endDate: "2026-03-10" },
        }),
      );
      const done = await repos.tasks.setStatus(t.id, "completed");
      expect(done.status).toBe("completed");
      expect(done.recurrence).not.toBeNull();
      expect(done.completedAt).not.toBeNull();
    });

    it("editing a recurrence rule re-anchors it to the saved due date", async () => {
      const t = await repos.tasks.create(
        input({
          dueDate: "2026-01-31",
          recurrence: { frequency: "monthly", interval: 1, weekdays: [], endDate: null },
        }),
      );
      const edited = await repos.tasks.update(
        t.id,
        input({
          dueDate: "2026-03-15",
          recurrence: { frequency: "monthly", interval: 1, weekdays: [], endDate: null },
        }),
      );
      const done = await repos.tasks.setStatus(edited.id, "completed");
      expect(done.dueDate).toBe("2026-04-15");
    });

    it("completing a recurring occurrence resets its subtasks", async () => {
      const t = await repos.tasks.create(
        input({
          dueDate: "2026-03-10",
          recurrence: { frequency: "daily", interval: 1, weekdays: [], endDate: null },
        }),
      );
      const sub = await repos.tasks.addSubtask(t.id, "check");
      await repos.tasks.setSubtaskCompleted(sub.id, true);
      await repos.tasks.setStatus(t.id, "completed");
      const [after] = await repos.tasks.listSubtasks(t.id);
      expect(after?.completed).toBe(false);
    });
  });

  describe("reminders", () => {
    it("fires once and does not duplicate after editing unrelated fields", async () => {
      const t = await repos.tasks.create(
        input({ dueDate: "2026-03-10", dueTime: "10:00", reminderOffsetMinutes: 30 }),
      );
      expect(t.reminder?.offsetMinutes).toBe(30);

      clock = new Date(2026, 2, 10, 9, 35);
      const due = await repos.tasks.dueReminders(clock.toISOString());
      expect(due.map((d) => d.taskId)).toEqual([t.id]);
      await repos.tasks.markReminderFired(t.id);

      await repos.tasks.update(
        t.id,
        input({
          title: "renamed",
          dueDate: "2026-03-10",
          dueTime: "10:00",
          reminderOffsetMinutes: 30,
        }),
      );
      expect(await repos.tasks.dueReminders(clock.toISOString())).toHaveLength(0);
    });

    it("re-notifies when the deadline moves to a different fire time", async () => {
      const t = await repos.tasks.create(
        input({ dueDate: "2026-03-10", dueTime: "10:00", reminderOffsetMinutes: 30 }),
      );
      await repos.tasks.markReminderFired(t.id);
      await repos.tasks.update(
        t.id,
        input({ dueDate: "2026-03-10", dueTime: "12:00", reminderOffsetMinutes: 30 }),
      );
      clock = new Date(2026, 2, 10, 11, 45);
      expect(await repos.tasks.dueReminders(clock.toISOString())).toHaveLength(1);
    });

    it("completed tasks never produce reminders", async () => {
      const t = await repos.tasks.create(
        input({ dueDate: "2026-03-10", dueTime: "10:00", reminderOffsetMinutes: 0 }),
      );
      await repos.tasks.setStatus(t.id, "completed");
      clock = new Date(2026, 2, 10, 11, 0);
      expect(await repos.tasks.dueReminders(clock.toISOString())).toHaveLength(0);
    });
  });

  describe("foreign keys and project deletion policy", () => {
    it("deleting a project keeps its tasks and moves them to the Inbox", async () => {
      const p = await repos.projects.create({
        name: "Home",
        description: null,
        color: "#AEA7F0",
        icon: "home",
      });
      const t = await repos.tasks.create(input({ title: "keep me", projectId: p.id }));
      await repos.projects.delete(p.id);
      const survivor = await repos.tasks.get(t.id);
      expect(survivor.title).toBe("keep me");
      expect(survivor.projectId).toBeNull();
    });

    it("refuses a task that references a missing project", async () => {
      await expect(repos.tasks.create(input({ projectId: "missing" }))).rejects.toThrow();
    });

    it("moves a task and its details to the trash and can restore it", async () => {
      const t = await repos.tasks.create(
        input({ dueDate: "2026-03-10", reminderOffsetMinutes: 5 }),
      );
      await repos.tasks.addSubtask(t.id, "child");
      await repos.myDay.add(t.id, "2026-03-10");
      await repos.tasks.setStatus(t.id, "completed");
      await repos.tasks.delete(t.id);
      const doc = db.saved();
      expect(doc.tasks).toHaveLength(0);
      expect(doc.trash).toHaveLength(1);
      expect(doc.myDay).toHaveLength(0);
      expect(doc.completions).toHaveLength(1);
      expect(doc.completions[0]?.taskId).toBe(t.id);
      await repos.tasks.restore(t.id);
      expect(await repos.tasks.listTrash()).toHaveLength(0);
      expect(await repos.tasks.listSubtasks(t.id)).toHaveLength(1);
      expect((await repos.tasks.get(t.id)).status).toBe("completed");
    });

    it("refuses to move tasks into a missing project, and changes none of them", async () => {
      const a = await repos.tasks.create(input({ title: "a" }));
      await expect(repos.tasks.bulkMove([a.id], "missing")).rejects.toThrow(/does not exist/);
      expect((await repos.tasks.get(a.id)).projectId).toBeNull();
    });

    it("bulk status changes are all-or-nothing", async () => {
      const a = await repos.tasks.create(input({ title: "a" }));
      const b = await repos.tasks.create(input({ title: "b", status: "cancelled" }));
      await expect(repos.tasks.bulkSetStatus([a.id, b.id], "completed")).rejects.toThrow(
        /Cannot change/,
      );
      expect((await repos.tasks.get(a.id)).status).toBe("todo");
    });
  });

  describe("subtasks", () => {
    it("adds, completes, reorders and reports progress on the parent", async () => {
      const t = await repos.tasks.create(input());
      const a = await repos.tasks.addSubtask(t.id, "first");
      const b = await repos.tasks.addSubtask(t.id, "second");
      await repos.tasks.setSubtaskCompleted(a.id, true);
      await repos.tasks.reorderSubtasks([b.id, a.id]);
      const subs = await repos.tasks.listSubtasks(t.id);
      expect(subs.map((s) => s.title)).toEqual(["second", "first"]);
      const parent = await repos.tasks.get(t.id);
      expect(parent.subtaskTotal).toBe(2);
      expect(parent.subtaskCompleted).toBe(1);
    });
  });

  describe("My Day", () => {
    it("is independent of due dates and scoped per local day", async () => {
      const t = await repos.tasks.create(input({ title: "no deadline" }));
      await repos.myDay.add(t.id, "2026-03-10");
      await repos.myDay.add(t.id, "2026-03-10"); // idempotent
      expect(await repos.myDay.entriesFor("2026-03-10")).toHaveLength(1);
      expect(await repos.myDay.entriesFor("2026-03-11")).toHaveLength(0);
      await repos.myDay.remove(t.id, "2026-03-10");
      expect(await repos.tasks.get(t.id)).toBeDefined();
    });
  });

  describe("settings persistence", () => {
    it("returns defaults, then persists and reloads changes", async () => {
      expect(await repos.settings.load()).toEqual(DEFAULT_SETTINGS);
      await repos.settings.save({ accent: "mint", density: "compact", focusDurationMin: 50 });
      const reloaded = await createRepositories(
        (await openMemoryStore(db)).store,
        () => clock,
      ).settings.load();
      expect(reloaded.accent).toBe("mint");
      expect(reloaded.density).toBe("compact");
      expect(reloaded.focusDurationMin).toBe(50);
      expect(reloaded.themeMode).toBe("dark");
    });
  });

  describe("focus sessions and statistics", () => {
    it("records focus time and counts completed task occurrences by local day", async () => {
      await repos.focus.recordSession({
        kind: "focus",
        plannedMs: 25 * 60_000,
        elapsedMs: 25 * 60_000,
        outcome: "completed",
        taskId: null,
        startedAt: NOW.toISOString(),
        endedAt: NOW.toISOString(),
        localDay: "2026-03-10",
      });
      const totals = await repos.focus.totals("2026-03-01", "2026-03-31");
      expect(totals).toEqual({ sessions: 1, focusMs: 25 * 60_000 });

      const t = await repos.tasks.create(input({ title: "tracked" }));
      await repos.tasks.setStatus(t.id, "completed");
      const days = await repos.stats.completionsByDay("2026-03-01", "2026-03-31");
      expect(days).toEqual([{ day: "2026-03-10", completed: 1 }]);
      const overview = await repos.stats.overview("2026-03-10");
      expect(overview).toMatchObject({ total: 1, completed: 1, pending: 0, overdue: 0 });
    });

    it("abandoned focus blocks do not count toward focus time", async () => {
      await repos.focus.recordSession({
        kind: "focus",
        plannedMs: 25 * 60_000,
        elapsedMs: 60_000,
        outcome: "abandoned",
        taskId: null,
        startedAt: NOW.toISOString(),
        endedAt: NOW.toISOString(),
        localDay: "2026-03-10",
      });
      expect(await repos.focus.totals("2026-03-01", "2026-03-31")).toEqual({
        sessions: 0,
        focusMs: 0,
      });
    });
  });
});

describe("task details and attachments", () => {
  let repos: Repositories;

  beforeEach(async () => {
    const { store } = await openMemoryStore(undefined, () => NOW);
    repos = createRepositories(store, () => NOW);
  });

  it("adds, edits and deletes details; only assignments and exams keep a deadline and progress", async () => {
    const task = await repos.tasks.create(input({ title: "Chinese" }));
    const hw = await repos.tasks.addDetail(task.id, {
      kind: "assignment",
      title: "  Exercise 3  ",
      content: "  ",
      dueDate: "2026-03-12",
      status: "inProgress",
    });
    expect(hw).toMatchObject({
      title: "Exercise 3",
      content: null,
      dueDate: "2026-03-12",
      status: "inProgress",
    });

    const info = await repos.tasks.addDetail(task.id, {
      kind: "info",
      title: "Room B2.04",
      content: null,
      dueDate: "2026-03-12",
      status: "done",
    });
    expect(info).toMatchObject({ dueDate: null, status: "todo" });

    await repos.tasks.updateDetail(hw.id, { ...hw, status: "done" });
    expect((await repos.tasks.listDetails(task.id)).map((d) => [d.title, d.status])).toEqual([
      ["Exercise 3", "done"],
      ["Room B2.04", "todo"],
    ]);

    await expect(repos.tasks.addDetail(task.id, { ...hw, title: " " })).rejects.toBeInstanceOf(
      TaskValidationError,
    );

    await repos.tasks.deleteDetail(info.id);
    expect(await repos.tasks.listDetails(task.id)).toHaveLength(1);

    const copy = await repos.tasks.duplicate(task.id);
    expect(await repos.tasks.listDetails(copy.id)).toMatchObject([
      { title: "Exercise 3", status: "todo" },
    ]);
  });

  it("records attachments and reports which stored files are still in use", async () => {
    const task = await repos.tasks.create(input({ title: "Report" }));
    const a = await repos.tasks.addAttachment(task.id, {
      id: "0b7a3c2e-1d4f-4a6b-9c8d-7e6f5a4b3c2d",
      name: "notes.pdf",
      file: "0b7a3c2e-1d4f-4a6b-9c8d-7e6f5a4b3c2d.pdf",
      mime: "application/pdf",
      size: 1200,
    });
    expect(await repos.tasks.listAttachments(task.id)).toMatchObject([
      { name: "notes.pdf", size: 1200 },
    ]);
    expect(repos.tasks.attachmentFiles()).toEqual([a.file]);

    // Copies do not share the stored file.
    const copy = await repos.tasks.duplicate(task.id);
    expect(await repos.tasks.listAttachments(copy.id)).toEqual([]);

    const link = await repos.tasks.addLink(task.id, "https://example.com/notes", null);
    expect(link).toMatchObject({
      name: "example.com · notes",
      file: "",
      link: "https://example.com/notes",
    });
    // Links have no stored copy, so they never count as files in use.
    expect(repos.tasks.attachmentFiles()).toEqual([a.file]);
    await expect(repos.tasks.addLink(task.id, "not a link", null)).rejects.toBeInstanceOf(
      TaskValidationError,
    );
    expect(await repos.tasks.removeAttachment(link.id)).toBeNull();
    expect(await repos.tasks.removeAttachment(a.id)).toBe(a.file);
    expect(repos.tasks.attachmentFiles()).toEqual([]);

    // The stored copy stays available while the task is in the trash.
    await repos.tasks.addAttachment(task.id, { ...a, id: "1b7a3c2e-1d4f-4a6b-9c8d-7e6f5a4b3c2d" });
    await repos.tasks.delete(task.id);
    expect(repos.tasks.attachmentFiles()).toHaveLength(1);
    const removed = await repos.tasks.deleteForever([task.id]);
    expect(removed).toHaveLength(1);
    expect(repos.tasks.attachmentFiles()).toEqual([]);
  });
});

describe("moving a task to another day", () => {
  it("keeps the time and shifts a start date that would fall after the new due date", async () => {
    const { store } = await openMemoryStore(undefined, () => NOW);
    const repos = createRepositories(store, () => NOW);
    const task = await repos.tasks.create(
      input({ title: "Flight", dueDate: "2026-03-19", dueTime: "06:15", startDate: "2026-03-18" }),
    );
    const moved = await repos.tasks.setDueDate(task.id, "2026-03-12");
    expect(moved).toMatchObject({
      dueDate: "2026-03-12",
      dueTime: "06:15",
      startDate: "2026-03-11",
    });
    const later = await repos.tasks.setDueDate(task.id, "2026-03-25");
    expect(later).toMatchObject({
      dueDate: "2026-03-25",
      dueTime: "06:15",
      startDate: "2026-03-11",
    });
  });
});

describe("completion history", () => {
  const counts = (repos: Repositories) =>
    repos.stats.completionCounts(
      "2026-03-01T00:00:00.000Z",
      "2026-03-01T00:00:00.000Z",
      "2026-03-01T00:00:00.000Z",
    );

  it("drops the entry when a task is taken back out of Done, by any route", async () => {
    const { store } = await openMemoryStore(undefined, () => NOW);
    const repos = createRepositories(store, () => NOW);
    const a = await repos.tasks.create(input({ title: "A" }));
    const b = await repos.tasks.create(input({ title: "B" }));

    await repos.tasks.setStatus(a.id, "completed");
    await repos.tasks.setStatus(a.id, "todo");
    await repos.tasks.bulkSetStatus([a.id, b.id], "completed");
    await repos.tasks.bulkSetStatus([a.id], "in_progress");
    expect((await counts(repos)).today).toBe(1);

    // Finishing and reopening from the form counts the same way.
    await repos.tasks.update(a.id, { ...input({ title: "A" }), status: "completed" });
    expect((await counts(repos)).today).toBe(2);
    await repos.tasks.update(a.id, { ...input({ title: "A" }), status: "todo" });
    expect((await counts(repos)).today).toBe(1);
  });

  it("cleans entries left by older versions when the file is opened", async () => {
    const file = new MemoryDataFile();
    const { store } = await openMemoryStore(file, () => NOW);
    const repos = createRepositories(store, () => NOW);
    const open = await repos.tasks.create(input({ title: "Never done" }));
    const done = await repos.tasks.create(input({ title: "Done" }));
    await repos.tasks.setStatus(done.id, "completed");
    const doc = JSON.parse(file.main ?? "{}") as { completions: Record<string, unknown>[] };
    const entry = (taskId: string, id: string) => ({
      id,
      taskId,
      completedAt: "2026-03-10T08:00:00.000Z",
      projectId: null,
      localDay: "2026-03-10",
    });
    doc.completions.push(entry(open.id, "x1"), entry(open.id, "x2"), entry(done.id, "x3"));
    file.main = JSON.stringify(doc);

    const reopened = createRepositories((await DataStore.open(file, () => NOW)).store, () => NOW);
    expect(await reopened.tasks.repairCompletionLog()).toBe(3);
    expect((await counts(reopened)).today).toBe(1);
    expect(await reopened.tasks.repairCompletionLog()).toBe(0);
  });
});
