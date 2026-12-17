import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { ArrowDown, ArrowUp, Plus, Sun, X } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  IconButton,
  Input,
  PageHeader,
  ProgressBar,
  Skeleton,
} from "@/components/ui/primitives";
import {
  useMyDayEntries,
  useTaskMutations,
  useTasks,
  useSaveTask,
  localToday,
  useProjects,
} from "@/hooks/data";
import { useRepos } from "@/app/repo-context";
import { partitionMyDay, unfinishedFromDay } from "@/domain/my-day";
import { addDays } from "@/domain/calendar-date";
import { validateTaskInput, TaskValidationError } from "@/domain/task-rules";
import { useSettings } from "@/hooks/use-settings";
import { relativeDayLabel } from "@/lib/format";
import type { Project, Task } from "@/domain/types";
import { TaskRow } from "@/features/tasks/TaskRow";
import { DetailAside } from "@/components/layout/DetailAside";
import { TaskDetailPanel } from "@/features/tasks/TaskDetailPanel";
import { useQuery } from "@tanstack/react-query";
import { common, translateError } from "@/i18n/common";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { formatInstant } from "@/lib/format";

const messages = defineMessages({
  en: {
    title: "My Day",
    doneToday: (done: number, total: number) => `${String(done)} of ${String(total)} done today`,
    completion: "My Day completion",
    addPlaceholder: "Add a task to My Day",
    invalidTask: "Invalid task.",
    couldNotAdd: "Could not add the task.",
    loading: "Loading My Day",
    emptyTitle: "Plan your day",
    emptyBody:
      "Add tasks to My Day to focus on them today. Adding a task here never requires a due date.",
    overdue: "Overdue",
    planned: "Planned",
    completed: "Completed",
    moveUp: "Move up",
    moveDown: "Move down",
    unfinishedFrom: (day: string) => `Unfinished from ${day.toLowerCase()}`,
    carryHint: "Not added automatically. Choose what to carry over.",
    addToToday: "Add to today",
    dueToday: "Scheduled for today",
    dueTodayHint: "Everything due today, in time order.",
    addToMyDay: "Add to My Day",
    details: "Task details",
    remove: (title: string) => `Remove ${title} from My Day`,
  },
  vi: {
    title: "Ngày của tôi",
    doneToday: (done: number, total: number) => `Hôm nay đã xong ${String(done)}/${String(total)}`,
    completion: "Tiến độ Ngày của tôi",
    addPlaceholder: "Thêm công việc vào Ngày của tôi",
    invalidTask: "Công việc không hợp lệ.",
    couldNotAdd: "Không thêm được công việc.",
    loading: "Đang tải Ngày của tôi",
    emptyTitle: "Lên kế hoạch cho hôm nay",
    emptyBody:
      "Thêm công việc vào Ngày của tôi để tập trung trong hôm nay. Không cần đặt ngày đến hạn.",
    overdue: "Quá hạn",
    planned: "Đã lên kế hoạch",
    completed: "Đã hoàn thành",
    moveUp: "Chuyển lên",
    moveDown: "Chuyển xuống",
    unfinishedFrom: (day: string) => `Chưa xong từ ${day.toLowerCase()}`,
    carryHint: "Không tự động thêm. Hãy chọn việc cần chuyển sang.",
    addToToday: "Thêm vào hôm nay",
    dueToday: "Lịch hôm nay",
    dueTodayHint: "Mọi việc đến hạn hôm nay, theo thứ tự giờ.",
    addToMyDay: "Thêm vào Ngày của tôi",
    details: "Chi tiết công việc",
    remove: (title: string) => `Bỏ ${title} khỏi Ngày của tôi`,
  },
  zh: {
    title: "我的一天",
    doneToday: (done: number, total: number) => `今天已完成 ${String(done)}/${String(total)}`,
    completion: "我的一天完成度",
    addPlaceholder: "添加任务到我的一天",
    invalidTask: "任务无效。",
    couldNotAdd: "无法添加任务。",
    loading: "正在加载我的一天",
    emptyTitle: "规划你的一天",
    emptyBody: "把任务添加到我的一天，专注于今天要做的事。无需设置截止日期。",
    overdue: "已逾期",
    planned: "已计划",
    completed: "已完成",
    moveUp: "上移",
    moveDown: "下移",
    unfinishedFrom: (day: string) => `${day}未完成`,
    carryHint: "不会自动添加，请选择要延续的任务。",
    addToToday: "添加到今天",
    dueToday: "今天的日程",
    dueTodayHint: "今天到期的所有任务，按时间排序。",
    addToMyDay: "添加到我的一天",
    details: "任务详情",
    remove: (title: string) => `将 ${title} 从我的一天移除`,
  },
});

/**
 * My Day policy (domain/my-day.ts): membership is independent of due dates, scoped to the local
 * day, and resets automatically at local midnight without deleting any task.
 */
export function MyDayPage() {
  const today = localToday();
  const now = new Date();
  const { data: entries = [], isPending: entriesPending } = useMyDayEntries(today);
  const { data: allTasks = [], isPending: tasksPending } = useTasks({ planDay: today });
  const { data: projects = [] } = useProjects(true);
  const { myDay } = useRepos();
  const { data: settings } = useSettings();
  const mutations = useTaskMutations();
  const saveTask = useSaveTask();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("task");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const t = useMessages(messages);
  const tx = t; // for callbacks where `t` names a task
  const c = useMessages(common);

  const yesterday = addDays(today, -1);
  const { data: previousEntries = [] } = useQuery({
    queryKey: ["myDay", "entries", yesterday],
    queryFn: () => myDay.entriesFor(yesterday),
  });

  const partition = useMemo(
    () => partitionMyDay(allTasks, entries, today, now),
    [allTasks, entries, today, now],
  );
  const plannedCount =
    partition.overdue.length + partition.planned.length + partition.completed.length;
  const percent = plannedCount === 0 ? 0 : (partition.completed.length / plannedCount) * 100;
  const offerYesterday = useMemo(
    () =>
      unfinishedFromDay(allTasks, previousEntries, yesterday).filter(
        (t) => !entries.some((e) => e.taskId === t.id),
      ),
    [allTasks, previousEntries, entries, yesterday],
  );
  // Everything due today shows up here on its own, without being added to My Day first:
  // all-day tasks first, then by start time.
  const dueTodaySuggestions = useMemo(
    () =>
      allTasks
        .filter(
          (t) =>
            t.dueDate === today &&
            t.status !== "cancelled" &&
            !entries.some((e) => e.taskId === t.id),
        )
        .sort((a, b) => (a.dueTime ?? "").localeCompare(b.dueTime ?? "")),
    [allTasks, entries, today],
  );
  const scheduledOpen = dueTodaySuggestions.filter((t) => t.status !== "completed");
  const scheduledDone = dueTodaySuggestions.filter((t) => t.status === "completed");
  const completed = [...partition.completed, ...scheduledDone];
  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p] as const)), [projects]);

  const openTask = (id: string) => {
    const next = new URLSearchParams(params);
    next.set("task", id);
    setParams(next);
  };
  const closeTask = () => {
    const next = new URLSearchParams(params);
    next.delete("task");
    setParams(next, { replace: true });
  };

  const orderedIds = (list: Task[]) => list.map((t) => t.id);
  const planned = partition.planned;
  const move = (index: number, dir: -1 | 1) => {
    const ids = [...orderedIds(planned)];
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j] as string, ids[index] as string];
    const fullOrder = [
      ...partition.overdue,
      ...ids.map((id) => planned.find((t) => t.id === id) as Task),
      ...partition.completed,
    ].map((t) => t.id);
    mutations.reorderMyDay.mutate({ day: today, ids: fullOrder });
  };

  const addDraft = async () => {
    const title = draft.trim();
    if (!title) return;
    try {
      const input = validateTaskInput({
        title,
        description: null,
        status: "todo",
        priority: settings?.defaultPriority ?? "none",
        projectId: null,
        dueDate: null,
        dueTime: null,
        startDate: null,
        reminderOffsetMinutes: null,
        recurrence: null,
        tags: [],
      });
      const task = await saveTask.mutateAsync({ id: null, input });
      await mutations.addToMyDay.mutateAsync({ id: task.id, day: today });
      setDraft("");
      setError(null);
    } catch (e) {
      setError(
        e instanceof TaskValidationError
          ? translateError(Object.values(e.issues)[0] ?? t.invalidTask)
          : t.couldNotAdd,
      );
    }
  };

  const loading = entriesPending || tasksPending;
  const total =
    partition.overdue.length +
    partition.planned.length +
    partition.completed.length +
    dueTodaySuggestions.length;

  return (
    <div className="flex h-full min-h-0">
      <section
        className="flex min-w-0 flex-1 flex-col gap-6 overflow-y-auto px-8 py-7"
        aria-labelledby="my-day-title"
      >
        <PageHeader
          title={t.title}
          subtitle={`${relativeDayLabel(today, today)} · ${formatInstant(new Date(), { weekday: "long", day: "numeric", month: "long" })}`}
        />

        <Card className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <p className="text-sm text-text-secondary">{t.doneToday(completed.length, total)}</p>
            <p className="text-2xl font-semibold text-text-primary">{Math.round(percent)}%</p>
          </div>
          <ProgressBar value={percent} label={t.completion} />
        </Card>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void addDraft();
          }}
        >
          <div className="relative flex-1">
            <Plus
              size={15}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <Input
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setError(null);
              }}
              placeholder={t.addPlaceholder}
              aria-label={t.addPlaceholder}
              maxLength={200}
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="primary" disabled={draft.trim().length === 0}>
            {c.actions.add}
          </Button>
        </form>
        {error ? (
          <p role="alert" className="-mt-4 text-xs text-danger">
            {error}
          </p>
        ) : null}

        {loading ? (
          <div className="flex flex-col gap-3" aria-busy="true" aria-label={t.loading}>
            <Skeleton />
            <Skeleton />
            <Skeleton className="w-1/2" />
          </div>
        ) : total === 0 ? (
          <EmptyState icon={<Sun size={20} />} title={t.emptyTitle} description={t.emptyBody} />
        ) : null}

        {scheduledOpen.length > 0 ? (
          <Section title={t.dueToday} count={scheduledOpen.length} hint={t.dueTodayHint}>
            {scheduledOpen.map((t) => (
              <DayRow
                key={t.id}
                task={t}
                entryDay={today}
                projectById={projectById}
                selected={selectedId === t.id}
                onOpen={openTask}
              />
            ))}
          </Section>
        ) : null}

        {partition.overdue.length > 0 ? (
          <Section title={t.overdue} count={partition.overdue.length} tone="danger">
            {partition.overdue.map((t) => (
              <DayRow
                key={t.id}
                task={t}
                entryDay={today}
                projectById={projectById}
                selected={selectedId === t.id}
                onOpen={openTask}
                onRemove={() => {
                  mutations.removeFromMyDay.mutate({ id: t.id, day: today });
                }}
              />
            ))}
          </Section>
        ) : null}

        {planned.length > 0 ? (
          <Section title={t.planned} count={planned.length}>
            {planned.map((t, index) => (
              <div key={t.id} className="flex items-center gap-1">
                <div className="flex flex-col">
                  <IconButton
                    label={tx.moveUp}
                    disabled={index === 0}
                    onClick={() => {
                      move(index, -1);
                    }}
                    className="h-5 w-6"
                  >
                    <ArrowUp size={12} />
                  </IconButton>
                  <IconButton
                    label={tx.moveDown}
                    disabled={index === planned.length - 1}
                    onClick={() => {
                      move(index, 1);
                    }}
                    className="h-5 w-6"
                  >
                    <ArrowDown size={12} />
                  </IconButton>
                </div>
                <div className="min-w-0 flex-1">
                  <DayRow
                    task={t}
                    entryDay={today}
                    projectById={projectById}
                    selected={selectedId === t.id}
                    onOpen={openTask}
                    onRemove={() => {
                      mutations.removeFromMyDay.mutate({ id: t.id, day: today });
                    }}
                  />
                </div>
              </div>
            ))}
          </Section>
        ) : null}

        {completed.length > 0 ? (
          <Section title={t.completed} count={completed.length}>
            {completed.map((t) => (
              <DayRow
                key={t.id}
                task={t}
                entryDay={today}
                projectById={projectById}
                selected={selectedId === t.id}
                onOpen={openTask}
                onRemove={
                  scheduledDone.includes(t)
                    ? undefined
                    : () => {
                        mutations.removeFromMyDay.mutate({ id: t.id, day: today });
                      }
                }
              />
            ))}
          </Section>
        ) : null}

        {offerYesterday.length > 0 ? (
          <Section
            title={t.unfinishedFrom(relativeDayLabel(yesterday, today))}
            count={offerYesterday.length}
            hint={t.carryHint}
          >
            {offerYesterday.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 hover:bg-surface-elevated"
              >
                <span className="truncate text-sm text-text-primary">{t.title}</span>
                <Button
                  size="sm"
                  onClick={() => {
                    mutations.addToMyDay.mutate({ id: t.id, day: today });
                  }}
                >
                  {tx.addToToday}
                </Button>
              </div>
            ))}
          </Section>
        ) : null}
      </section>

      <DetailAside openId={selectedId} label={t.details}>
        {(id) => <TaskDetailPanel taskId={id} onClose={closeTask} />}
      </DetailAside>
    </div>
  );
}

function Section({
  title,
  count,
  children,
  tone,
  hint,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
  tone?: "danger";
  hint?: string;
}) {
  return (
    <section className="flex flex-col gap-1" aria-label={title}>
      <header className="flex items-baseline gap-2 px-1">
        <h2
          className={`text-xs font-semibold tracking-wide uppercase ${tone === "danger" ? "text-danger" : "text-text-secondary"}`}
        >
          {title}
        </h2>
        <span className="text-xs text-text-muted">{count}</span>
        {hint ? <span className="text-xs text-text-muted">· {hint}</span> : null}
      </header>
      {children}
    </section>
  );
}

function DayRow({
  task,
  entryDay,
  projectById,
  selected,
  onOpen,
  onRemove,
}: {
  task: Task;
  entryDay: string;
  projectById: Map<string, Project>;
  selected: boolean;
  onOpen: (id: string) => void;
  /** Takes the task out of My Day; absent for tasks shown because they are due today. */
  onRemove?: (() => void) | undefined;
}) {
  const mutations = useTaskMutations();
  const today = localToday();
  const t = useMessages(messages);
  return (
    <div className="group flex items-center gap-2" data-day={entryDay}>
      <div className="min-w-0 flex-1">
        <TaskRow
          task={task}
          project={task.projectId ? projectById.get(task.projectId) : undefined}
          today={today}
          now={new Date()}
          selected={selected}
          onOpen={onOpen}
          onToggleComplete={(t) => {
            mutations.setStatus.mutate({
              id: t.id,
              status: t.status === "completed" ? "todo" : "completed",
            });
          }}
        />
      </div>
      {onRemove && !task.historical ? (
        <IconButton
          label={t.remove(task.title)}
          onClick={onRemove}
          className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        >
          <X size={14} />
        </IconButton>
      ) : (
        <span className="w-8 shrink-0" aria-hidden="true" />
      )}
    </div>
  );
}
