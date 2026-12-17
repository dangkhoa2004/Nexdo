import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { useRepos } from "@/app/repo-context";
import type { TaskInput } from "@/domain/task-rules";
import type { TaskQuery } from "@/infrastructure/repositories/task-repository";
import type { ProjectInput } from "@/infrastructure/repositories/project-repository";
import { OPEN_STATUSES, type TaskStatus, type TaskPriority } from "@/domain/types";
import { addDays, toLocalDateString } from "@/domain/calendar-date";
import { attachmentFileName, MAX_ATTACHMENT_BYTES, type DetailInput } from "@/domain/task-details";
import { attachmentFiles } from "@/infrastructure/tauri/attachment-files";

/*
 * Query domains. Every mutation names the domains it changes and invalidates exactly those,
 * so a completed task refreshes lists, My Day, dashboards and statistics, and nothing else.
 */
export type Domain = "tasks" | "projects" | "myDay" | "stats" | "focus";

export function invalidateDomains(qc: QueryClient, domains: readonly Domain[]): Promise<void> {
  return Promise.all(domains.map((d) => qc.invalidateQueries({ queryKey: [d] }))).then(
    () => undefined,
  );
}

const TASK_DOMAINS: readonly Domain[] = ["tasks", "myDay", "stats", "projects"];

export function useTasks(query: TaskQuery, options: { keepPrevious?: boolean } = {}) {
  const { tasks } = useRepos();
  return useQuery({
    queryKey: ["tasks", "list", query],
    queryFn: () => tasks.list(query),
    // Each calendar range has its own key. Keep recent pages for backtracking only.
    gcTime: query.dueFrom && query.dueTo ? 30_000 : undefined,
    // The calendar keeps showing the previous range while the next one loads, so paging
    // between months slides instead of flashing a loading state.
    placeholderData: options.keepPrevious ? keepPreviousData : undefined,
  });
}

export function useTask(id: string | null) {
  const { tasks } = useRepos();
  return useQuery({
    queryKey: ["tasks", "detail", id],
    queryFn: () => (id ? tasks.find(id) : Promise.resolve(null)),
    enabled: id !== null,
  });
}

export function useTrash() {
  const { tasks } = useRepos();
  return useQuery({ queryKey: ["trash"], queryFn: () => tasks.listTrash() });
}

export function useTrashMutations() {
  const { tasks } = useRepos();
  const qc = useQueryClient();
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["trash"] }),
      invalidateDomains(qc, ["tasks", "myDay", "stats", "projects"]),
    ]);
  return {
    restore: useMutation({ mutationFn: (id: string) => tasks.restore(id), onSuccess: refresh }),
    deleteForever: useMutation({
      mutationFn: async (ids: string[]) => {
        const files = await tasks.deleteForever(ids);
        await Promise.allSettled(files.map((file) => attachmentFiles.remove(file)));
      },
      onSuccess: refresh,
    }),
  };
}

export function useSubtasks(taskId: string | null) {
  const { tasks } = useRepos();
  return useQuery({
    queryKey: ["tasks", "subtasks", taskId],
    queryFn: () => (taskId ? tasks.listSubtasks(taskId) : Promise.resolve([])),
    enabled: taskId !== null,
  });
}

export function useProjects(includeArchived = false) {
  const { projects } = useRepos();
  return useQuery({
    queryKey: ["projects", "list", includeArchived],
    queryFn: () => projects.list(includeArchived),
  });
}

export function useProjectProgress() {
  const { projects } = useRepos();
  return useQuery({
    queryKey: ["projects", "progress"],
    queryFn: () => projects.progress(),
  });
}

export function useMyDayEntries(day: string) {
  const { myDay } = useRepos();
  return useQuery({
    queryKey: ["myDay", "entries", day],
    queryFn: () => myDay.entriesFor(day),
  });
}

/** Saves a task (create when id is null). Returns the saved task. */
export function useSaveTask() {
  const { tasks } = useRepos();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string | null; input: TaskInput }) =>
      id ? tasks.update(id, input) : tasks.create(input),
    onSuccess: () => {
      void invalidateDomains(qc, TASK_DOMAINS);
    },
  });
}

export function useTaskMutations() {
  const { tasks, myDay } = useRepos();
  const qc = useQueryClient();
  const done = () => invalidateDomains(qc, TASK_DOMAINS);
  return {
    setStatus: useMutation({
      mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
        tasks.setStatus(id, status),
      onSuccess: done,
    }),
    setPriority: useMutation({
      mutationFn: ({ id, priority }: { id: string; priority: TaskPriority }) =>
        tasks.setPriority(id, priority),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => tasks.delete(id),
      onSuccess: () => Promise.all([done(), qc.invalidateQueries({ queryKey: ["trash"] })]),
    }),
    duplicate: useMutation({
      mutationFn: (id: string) => tasks.duplicate(id),
      onSuccess: done,
    }),
    /** Moves a task to another day, keeping its time. */
    moveToDate: useMutation({
      mutationFn: ({ id, from, date }: { id: string; from: string; date: string }) =>
        tasks.moveOccurrence(id, from, date),
      onSuccess: done,
    }),
    bulkSetStatus: useMutation({
      mutationFn: ({ ids, status }: { ids: string[]; status: TaskStatus }) =>
        tasks.bulkSetStatus(ids, status),
      onSuccess: done,
    }),
    bulkDelete: useMutation({
      mutationFn: (ids: string[]) => tasks.bulkDelete(ids),
      onSuccess: () => Promise.all([done(), qc.invalidateQueries({ queryKey: ["trash"] })]),
    }),
    bulkMove: useMutation({
      mutationFn: ({ ids, projectId }: { ids: string[]; projectId: string | null }) =>
        tasks.bulkMove(ids, projectId),
      onSuccess: done,
    }),
    reorder: useMutation({
      mutationFn: (ids: string[]) => tasks.reorder(ids),
      onSuccess: done,
    }),
    addToMyDay: useMutation({
      mutationFn: ({ id, day }: { id: string; day: string }) => myDay.add(id, day),
      onSuccess: () => invalidateDomains(qc, ["myDay"]),
    }),
    removeFromMyDay: useMutation({
      mutationFn: ({ id, day }: { id: string; day: string }) => myDay.remove(id, day),
      onSuccess: () => invalidateDomains(qc, ["myDay"]),
    }),
    reorderMyDay: useMutation({
      mutationFn: ({ day, ids }: { day: string; ids: string[] }) => myDay.reorder(day, ids),
      onSuccess: () => invalidateDomains(qc, ["myDay"]),
    }),
  };
}

export function useSubtaskMutations(taskId: string | null) {
  const { tasks } = useRepos();
  const qc = useQueryClient();
  const refresh = () => {
    if (taskId) {
      void qc.invalidateQueries({ queryKey: ["tasks", "subtasks", taskId] });
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", taskId] });
    }
    void invalidateDomains(qc, ["tasks", "stats"]);
  };
  return {
    add: useMutation({
      mutationFn: (title: string) => {
        if (!taskId) throw new Error("Save the task before adding subtasks.");
        return tasks.addSubtask(taskId, title);
      },
      onSuccess: refresh,
    }),
    toggle: useMutation({
      mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
        tasks.setSubtaskCompleted(id, completed),
      onSuccess: refresh,
    }),
    rename: useMutation({
      mutationFn: ({ id, title }: { id: string; title: string }) => tasks.renameSubtask(id, title),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => tasks.deleteSubtask(id),
      onSuccess: refresh,
    }),
    reorder: useMutation({
      mutationFn: (ids: string[]) => tasks.reorderSubtasks(ids),
      onSuccess: refresh,
    }),
  };
}

export function useTaskDetails(taskId: string) {
  const { tasks } = useRepos();
  return useQuery({
    queryKey: ["tasks", "details", taskId],
    queryFn: () => tasks.listDetails(taskId),
  });
}

export function useDetailMutations(taskId: string) {
  const { tasks } = useRepos();
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["tasks", "details", taskId] });
  };
  return {
    add: useMutation({
      mutationFn: (input: DetailInput) => tasks.addDetail(taskId, input),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: DetailInput }) =>
        tasks.updateDetail(id, input),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => tasks.deleteDetail(id),
      onSuccess: refresh,
    }),
  };
}

export function useAttachments(taskId: string) {
  const { tasks } = useRepos();
  return useQuery({
    queryKey: ["tasks", "attachments", taskId],
    queryFn: () => tasks.listAttachments(taskId),
  });
}

/** Thrown for files over the size limit; the message is translated by translateError. */
export class AttachmentTooLargeError extends Error {
  constructor(readonly fileName: string) {
    super("The file is larger than 50 MB.");
  }
}

export function useAttachmentMutations(taskId: string) {
  const { tasks } = useRepos();
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["tasks", "attachments", taskId] });
  };
  return {
    /** Copies the files into the app's attachments folder and records them on the task. */
    add: useMutation({
      mutationFn: async (files: readonly File[]) => {
        for (const f of files) {
          if (f.size > MAX_ATTACHMENT_BYTES) throw new AttachmentTooLargeError(f.name);
        }
        for (const f of files) {
          const id = crypto.randomUUID();
          const file = attachmentFileName(id, f.name);
          await attachmentFiles.write(file, new Uint8Array(await f.arrayBuffer()));
          try {
            await tasks.addAttachment(taskId, {
              id,
              name: f.name,
              file,
              mime: f.type || "application/octet-stream",
              size: f.size,
            });
          } catch (err) {
            await attachmentFiles.remove(file).catch(() => undefined);
            throw err;
          }
        }
      },
      onSettled: refresh,
    }),
    remove: useMutation({
      mutationFn: async (id: string) => {
        const file = await tasks.removeAttachment(id);
        // The record is gone first; a file left behind is cleaned up at the next start.
        if (file) await attachmentFiles.remove(file).catch(() => undefined);
      },
      onSuccess: refresh,
    }),
    addLink: useMutation({
      mutationFn: ({ text, name }: { text: string; name: string | null }) =>
        tasks.addLink(taskId, text, name),
      onSuccess: refresh,
    }),
    /** Opens a copied file or a link. */
    open: useMutation({
      mutationFn: (a: { file: string; link: string | null }) =>
        a.link ? attachmentFiles.openLink(a.link) : attachmentFiles.open(a.file),
    }),
    /** Shows a copied file or a linked path in Explorer. */
    reveal: useMutation({
      mutationFn: (a: { file: string; link: string | null }) =>
        a.link ? attachmentFiles.revealLink(a.link) : attachmentFiles.reveal(a.file),
    }),
  };
}

export function useProjectMutations() {
  const { projects } = useRepos();
  const qc = useQueryClient();
  const done = () => invalidateDomains(qc, ["projects", "tasks", "myDay", "stats"]);
  return {
    create: useMutation({
      mutationFn: (input: ProjectInput) => projects.create(input),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: ProjectInput }) =>
        projects.update(id, input),
      onSuccess: done,
    }),
    setArchived: useMutation({
      mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
        projects.setArchived(id, archived),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => projects.delete(id),
      onSuccess: done,
    }),
  };
}

export function useDashboardData(today: string) {
  const { tasks, stats, focus, myDay, projects } = useRepos();
  const weekStart = addDays(today, -6);
  return useQuery({
    queryKey: ["stats", "dashboard", today],
    queryFn: async () => {
      const [overview, allTasks, days, todays, projectList, progress, focusTotals] =
        await Promise.all([
          stats.overview(today),
          tasks.list({ planDay: today }),
          stats.completionsByDay(weekStart, today),
          myDay.entriesFor(today),
          projects.list(false),
          projects.progress(),
          focus.totals(today, today),
        ]);
      return { overview, allTasks, days, todays, projectList, progress, focusTotals };
    },
  });
}

export function useStatistics(today: string) {
  const { stats, focus, projects, tasks } = useRepos();
  return useQuery({
    queryKey: ["stats", "statistics", today],
    queryFn: async () => {
      const startOfDay = startOfLocalDay(today);
      const startOfWeek = startOfLocalDay(addDays(today, -6));
      const startOfMonth = startOfLocalDay(`${today.slice(0, 7)}-01`);
      const [counts, overview, trend, focusTotals, focusDaily, projectProgress, projectList, open] =
        await Promise.all([
          stats.completionCounts(startOfDay, startOfWeek, startOfMonth),
          stats.overview(today),
          stats.completionsByDay(addDays(today, -29), today),
          focus.totals(addDays(today, -29), today),
          focus.dailyFocus(addDays(today, -29), today),
          projects.progress(),
          projects.list(true),
          tasks.list({ statuses: [...OPEN_STATUSES] }),
        ]);
      return {
        counts,
        overview,
        trend,
        focusTotals,
        focusDaily,
        projectProgress,
        projectList,
        open,
      };
    },
  });
}

export function useFocusHistory() {
  const { focus } = useRepos();
  return useQuery({
    queryKey: ["focus", "history"],
    queryFn: () => focus.recent(30),
  });
}

/** Local start-of-day as a UTC ISO instant, so "today" matches the user's calendar. */
export function startOfLocalDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
}

export function localToday(): string {
  return toLocalDateString(new Date());
}
