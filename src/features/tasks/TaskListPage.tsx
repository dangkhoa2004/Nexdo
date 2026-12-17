import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { CheckCheck, ListChecks, Plus, Search, Trash2, FolderInput } from "lucide-react";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { useProjects, useTaskMutations, useTasks, localToday } from "@/hooks/data";
import { useSettings } from "@/hooks/use-settings";
import type { TaskStatusFilter } from "@/stores/ui-store";
import {
  completedLast,
  comparePriority,
  compareDue,
  validateTaskInput,
  TaskValidationError,
} from "@/domain/task-rules";
import { relativeDayLabel } from "@/lib/format";
import { addDays } from "@/domain/calendar-date";
import { OPEN_STATUSES, type SortMode, type Task } from "@/domain/types";
import type { TaskQuery } from "@/infrastructure/repositories/task-repository";
import { useSaveTask } from "@/hooks/data";
import { TaskRow } from "./TaskRow";
import { DetailAside } from "@/components/layout/DetailAside";
import { TaskDetailPanel } from "./TaskDetailPanel";
import { common, errorText, translateError } from "@/i18n/common";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";

export type TaskView =
  | { kind: "inbox" }
  | { kind: "upcoming" }
  | { kind: "all" }
  | { kind: "completed" }
  | { kind: "project"; projectId: string };

type ViewText = Record<TaskView["kind"], { title: string; subtitle: string }>;

const messages = defineMessages({
  en: {
    views: {
      inbox: { title: "Inbox", subtitle: "Tasks without a project." },
      upcoming: {
        title: "Upcoming",
        subtitle: "Tasks due from today onward, grouped by date.",
      },
      all: { title: "All tasks", subtitle: "Everything in one place." },
      completed: { title: "Completed", subtitle: "Finished tasks, most recent first." },
      project: { title: "Project", subtitle: "Tasks in this project." },
    } satisfies ViewText,
    invalidTask: "Invalid task.",
    couldNotAdd: "Could not add the task.",
    addPlaceholder: "Add a task and press Enter",
    addLabel: "Add a task",
    searchPlaceholder: "Search tasks",
    statusFilter: "Status filter",
    filterOpen: "Open",
    filterDone: "Done",
    filterAll: "All",
    sort: "Sort tasks",
    sortManual: "Manual order",
    sortDue: "Due date",
    sortPriority: "Priority",
    sortCreated: "Date created",
    sortTitle: "Title (A–Z)",
    bulkActions: "Bulk actions",
    selected: (n: number) => `${String(n)} selected`,
    complete: "Complete",
    moveSelected: "Move selected tasks to project",
    moveTo: "Move to…",
    clear: "Clear",
    selectAll: "Select all visible tasks",
    loadingTasks: "Loading tasks",
    couldNotLoad: "Could not load tasks",
    details: "Task details",
    confirmTitle: (n: number) => `Delete ${String(n)} task${n === 1 ? "" : "s"}?`,
    confirmBody: "The selected tasks and their attachments will move to the Trash.",
    confirmLabel: "Delete tasks",
    empty: {
      noMatch: "No matching tasks",
      noCompleted: "Nothing completed yet",
      noUpcoming: "Nothing scheduled ahead",
      noCompletedHere: "No completed tasks here",
      allClear: "All clear",
      tryOther: "Try a different search term or clear the filter.",
      finishHere: "Tasks you finish will appear here.",
      giveDate: "Give a task a due date to see it here.",
      addAbove: "Add a task above to get started.",
    },
  },
  vi: {
    views: {
      inbox: { title: "Hộp thư", subtitle: "Các công việc không thuộc dự án nào." },
      upcoming: {
        title: "Sắp tới",
        subtitle: "Công việc đến hạn từ hôm nay trở đi, nhóm theo ngày.",
      },
      all: { title: "Tất cả công việc", subtitle: "Mọi thứ ở cùng một chỗ." },
      completed: { title: "Đã hoàn thành", subtitle: "Công việc đã xong, mới nhất trước." },
      project: { title: "Dự án", subtitle: "Các công việc trong dự án này." },
    },
    invalidTask: "Công việc không hợp lệ.",
    couldNotAdd: "Không thêm được công việc.",
    addPlaceholder: "Thêm công việc rồi nhấn Enter",
    addLabel: "Thêm công việc",
    searchPlaceholder: "Tìm công việc",
    statusFilter: "Lọc trạng thái",
    filterOpen: "Chưa xong",
    filterDone: "Đã xong",
    filterAll: "Tất cả",
    sort: "Sắp xếp công việc",
    sortManual: "Thứ tự thủ công",
    sortDue: "Ngày đến hạn",
    sortPriority: "Độ ưu tiên",
    sortCreated: "Ngày tạo",
    sortTitle: "Tiêu đề (A–Z)",
    bulkActions: "Thao tác hàng loạt",
    selected: (n: number) => `Đã chọn ${String(n)}`,
    complete: "Hoàn thành",
    moveSelected: "Chuyển công việc đã chọn sang dự án",
    moveTo: "Chuyển đến…",
    clear: "Bỏ chọn",
    selectAll: "Chọn tất cả công việc đang hiển thị",
    loadingTasks: "Đang tải công việc",
    couldNotLoad: "Không tải được công việc",
    details: "Chi tiết công việc",
    confirmTitle: (n: number) => `Xóa ${String(n)} công việc?`,
    confirmBody: "Các công việc và tệp đính kèm đã chọn sẽ được chuyển vào Thùng rác.",
    confirmLabel: "Xóa công việc",
    empty: {
      noMatch: "Không có công việc phù hợp",
      noCompleted: "Chưa hoàn thành công việc nào",
      noUpcoming: "Chưa có lịch sắp tới",
      noCompletedHere: "Chưa có công việc hoàn thành ở đây",
      allClear: "Không còn việc gì",
      tryOther: "Thử từ khóa khác hoặc bỏ bộ lọc.",
      finishHere: "Công việc bạn hoàn thành sẽ hiện ở đây.",
      giveDate: "Đặt ngày đến hạn cho công việc để thấy ở đây.",
      addAbove: "Thêm một công việc ở trên để bắt đầu.",
    },
  },
  zh: {
    views: {
      inbox: { title: "收件箱", subtitle: "不属于任何项目的任务。" },
      upcoming: { title: "即将到来", subtitle: "从今天起到期的任务，按日期分组。" },
      all: { title: "全部任务", subtitle: "所有任务集中在这里。" },
      completed: { title: "已完成", subtitle: "已完成的任务，最新的在前。" },
      project: { title: "项目", subtitle: "此项目中的任务。" },
    },
    invalidTask: "任务无效。",
    couldNotAdd: "无法添加任务。",
    addPlaceholder: "输入任务后按 Enter",
    addLabel: "添加任务",
    searchPlaceholder: "搜索任务",
    statusFilter: "状态筛选",
    filterOpen: "未完成",
    filterDone: "已完成",
    filterAll: "全部",
    sort: "任务排序",
    sortManual: "手动排序",
    sortDue: "截止日期",
    sortPriority: "优先级",
    sortCreated: "创建日期",
    sortTitle: "标题（A–Z）",
    bulkActions: "批量操作",
    selected: (n: number) => `已选择 ${String(n)} 项`,
    complete: "完成",
    moveSelected: "将所选任务移到项目",
    moveTo: "移动到…",
    clear: "清除",
    selectAll: "选择所有可见任务",
    loadingTasks: "正在加载任务",
    couldNotLoad: "无法加载任务",
    details: "任务详情",
    confirmTitle: (n: number) => `删除 ${String(n)} 个任务？`,
    confirmBody: "所选任务及其附件将移至回收站。",
    confirmLabel: "删除任务",
    empty: {
      noMatch: "没有匹配的任务",
      noCompleted: "还没有完成的任务",
      noUpcoming: "暂无后续安排",
      noCompletedHere: "这里没有已完成的任务",
      allClear: "全部清空了",
      tryOther: "试试其他关键词或清除筛选。",
      finishHere: "你完成的任务会显示在这里。",
      giveDate: "为任务设置截止日期即可在此看到。",
      addAbove: "在上方添加一个任务开始吧。",
    },
  },
});

type ListText = (typeof messages)["en"];

export function TaskListPage({
  view,
  headerActions,
}: {
  view: TaskView;
  headerActions?: React.ReactNode;
}) {
  const today = localToday();
  const { data: settings } = useSettings();
  const { data: projects = [] } = useProjects(true);
  const [statusFilter, setStatusFilter] = useState<TaskStatusFilter>("all");
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("task");
  const [search, setSearch] = useState("");
  const filterText = useDeferredValue(search);
  // Deadlines have minute precision. Share one timestamp across all rows.
  const minute = Math.floor(Date.now() / 60000);
  const rowTime = useMemo(() => new Date(minute * 60000 + 1), [minute]);
  const [sort, setSort] = useState<SortMode>(settings?.defaultSort ?? "manual");
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [quickTitle, setQuickTitle] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);
  const saveTask = useSaveTask();
  const mutations = useTaskMutations();
  const t = useMessages(messages);
  const c = useMessages(common);

  const query = useMemo<TaskQuery>(
    () => buildQuery(view, statusFilter, today),
    [view, statusFilter, today],
  );
  const { data: rawTasks, isPending, isError, error, refetch } = useTasks(query);
  const tasks = useMemo(
    () => filterAndSort(rawTasks ?? [], view, filterText, sort).sort(completedLast),
    [rawTasks, view, filterText, sort],
  );

  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p] as const)), [projects]);
  const meta =
    view.kind === "project"
      ? {
          title: projectById.get(view.projectId)?.name ?? t.views.project.title,
          subtitle: projectById.get(view.projectId)?.description ?? t.views.project.subtitle,
        }
      : t.views[view.kind];

  const openTask = useCallback(
    (id: string) => {
      const next = new URLSearchParams(params);
      next.set("task", id);
      setParams(next, { replace: false });
    },
    [params, setParams],
  );
  const closeTask = () => {
    const next = new URLSearchParams(params);
    next.delete("task");
    setParams(next, { replace: true });
  };

  const changeStatus = mutations.setStatus.mutate;
  const toggleComplete = useCallback(
    (task: Task) => {
      changeStatus({
        id: task.id,
        status: task.status === "completed" ? "todo" : "completed",
      });
    },
    [changeStatus],
  );

  const onQuickAdd = async () => {
    const title = quickTitle.trim();
    if (!title) return;
    try {
      const input = validateTaskInput({
        title,
        description: null,
        status: "todo",
        priority: settings?.defaultPriority ?? "none",
        projectId: view.kind === "project" ? view.projectId : null,
        dueDate: view.kind === "upcoming" ? addDays(today, 1) : null,
        dueTime: null,
        startDate: null,
        reminderOffsetMinutes: null,
        recurrence: null,
        tags: [],
      });
      await saveTask.mutateAsync({ id: null, input });
      setQuickTitle("");
      setQuickError(null);
    } catch (e) {
      setQuickError(
        e instanceof TaskValidationError
          ? translateError(Object.values(e.issues)[0] ?? t.invalidTask)
          : t.couldNotAdd,
      );
    }
  };

  const selectedIds = [...selection];
  const toggleBulk = useCallback((id: string, checked: boolean) => {
    setSelection((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  const selectable = useMemo(() => tasks.filter((task) => !task.historical), [tasks]);
  const allVisibleSelected = selectable.length > 0 && selectable.every((t) => selection.has(t.id));

  const groups = useMemo(
    () => (view.kind === "upcoming" ? groupByDueDate(tasks) : null),
    [view.kind, tasks],
  );

  return (
    <div className="flex h-full min-h-0">
      <section
        className="flex min-w-0 flex-1 flex-col gap-5 overflow-hidden px-8 py-7"
        aria-labelledby="page-title"
      >
        <div id="page-title">
          <PageHeader title={meta.title} subtitle={meta.subtitle} actions={headerActions} />
        </div>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void onQuickAdd();
          }}
        >
          <div className="relative flex-1">
            <Plus
              size={15}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <Input
              value={quickTitle}
              onChange={(e) => {
                setQuickTitle(e.target.value);
                setQuickError(null);
              }}
              placeholder={t.addPlaceholder}
              aria-label={t.addLabel}
              maxLength={200}
              className="pl-9"
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            disabled={quickTitle.trim().length === 0 || saveTask.isPending}
          >
            {c.actions.add}
          </Button>
        </form>
        {quickError ? (
          <p role="alert" className="-mt-3 text-xs text-danger">
            {quickError}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-52 flex-1">
            <Search
              size={14}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
              }}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className="pl-9"
            />
          </div>
          {view.kind !== "completed" ? (
            <SegmentedControl
              label={t.statusFilter}
              value={statusFilter}
              options={
                [
                  { value: "open", label: t.filterOpen },
                  { value: "completed", label: t.filterDone },
                  { value: "all", label: t.filterAll },
                ] satisfies { value: TaskStatusFilter; label: string }[]
              }
              onChange={(value) => {
                setSelection(new Set());
                setStatusFilter(value);
              }}
            />
          ) : null}
          <Select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as SortMode);
            }}
            aria-label={t.sort}
            className="w-44"
          >
            <option value="manual">{t.sortManual}</option>
            <option value="due">{t.sortDue}</option>
            <option value="priority">{t.sortPriority}</option>
            <option value="created">{t.sortCreated}</option>
            <option value="title">{t.sortTitle}</option>
          </Select>
        </div>

        {selection.size > 0 ? (
          <div
            role="toolbar"
            aria-label={t.bulkActions}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-primary-muted bg-surface-elevated px-4 py-2"
          >
            <span className="mr-2 text-sm text-text-primary">{t.selected(selection.size)}</span>
            <Button
              size="sm"
              onClick={() => {
                mutations.bulkSetStatus.mutate(
                  { ids: selectedIds, status: "completed" },
                  {
                    onSuccess: () => {
                      setSelection(new Set());
                    },
                  },
                );
              }}
            >
              <CheckCheck size={14} aria-hidden="true" /> {t.complete}
            </Button>
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              <FolderInput size={14} aria-hidden="true" />
              <span className="sr-only">{t.moveSelected}</span>
              <Select
                size={1}
                className="w-40 py-1 text-xs"
                defaultValue=""
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === "") return;
                  mutations.bulkMove.mutate(
                    { ids: selectedIds, projectId: value === "__inbox__" ? null : value },
                    {
                      onSuccess: () => {
                        setSelection(new Set());
                      },
                    },
                  );
                  e.target.value = "";
                }}
              >
                <option value="">{t.moveTo}</option>
                <option value="__inbox__">{c.inbox}</option>
                {projects
                  .filter((p) => !p.archived)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </Select>
            </label>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                setConfirmBulkDelete(true);
              }}
            >
              <Trash2 size={14} aria-hidden="true" /> {c.actions.delete}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSelection(new Set());
              }}
            >
              {t.clear}
            </Button>
          </div>
        ) : null}

        <div className="flex items-center justify-between text-xs text-text-muted">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="accent-[var(--primary)]"
              checked={allVisibleSelected}
              disabled={!selectable.length}
              onChange={(e) => {
                setSelection(e.target.checked ? new Set(selectable.map((t) => t.id)) : new Set());
              }}
              aria-label={t.selectAll}
            />
            {c.taskCount(tasks.length)}
          </label>
        </div>

        <div
          className="-mx-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-6"
          role="table"
          data-long-list={tasks.length > 80 ? "true" : undefined}
          aria-label={meta.title}
        >
          {isPending ? (
            <div className="flex flex-col gap-3 py-2" aria-busy="true" aria-label={t.loadingTasks}>
              <Skeleton />
              <Skeleton />
              <Skeleton className="w-2/3" />
            </div>
          ) : isError ? (
            <EmptyState
              icon={<ListChecks size={20} />}
              title={t.couldNotLoad}
              description={errorText(error)}
              action={<Button onClick={() => void refetch()}>{c.actions.tryAgain}</Button>}
            />
          ) : tasks.length === 0 ? (
            <EmptyState
              icon={<ListChecks size={20} />}
              title={emptyTitle(t, view, statusFilter, search)}
              description={emptyDescription(t, view, search)}
            />
          ) : groups ? (
            groups.map((group) => (
              <div key={group.day} className="flex flex-col gap-1" role="rowgroup">
                <h2 className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-text-secondary uppercase">
                  {group.day === "no-date" ? c.noDate : relativeDayLabel(group.day, today)}
                </h2>
                {group.tasks.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    project={t.projectId ? projectById.get(t.projectId) : undefined}
                    today={today}
                    now={rowTime}
                    selected={selectedId === t.id}
                    checkedForBulk={selection.has(t.id)}
                    onOpen={openTask}
                    onToggleComplete={toggleComplete}
                    onToggleBulk={toggleBulk}
                    bulkMode={selection.size > 0}
                    showDue={false}
                  />
                ))}
              </div>
            ))
          ) : (
            tasks.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                project={t.projectId ? projectById.get(t.projectId) : undefined}
                today={today}
                now={rowTime}
                selected={selectedId === t.id}
                checkedForBulk={selection.has(t.id)}
                onOpen={openTask}
                onToggleComplete={toggleComplete}
                onToggleBulk={toggleBulk}
                bulkMode={selection.size > 0}
              />
            ))
          )}
        </div>
      </section>

      <DetailAside openId={selectedId} label={t.details}>
        {(id) => (
          <TaskDetailPanel
            taskId={id}
            onClose={closeTask}
            onDeleted={() => {
              setSelection(new Set());
            }}
            onDuplicated={(copyId) => {
              openTask(copyId);
            }}
          />
        )}
      </DetailAside>

      <ConfirmDialog
        open={confirmBulkDelete}
        onOpenChange={setConfirmBulkDelete}
        title={t.confirmTitle(selection.size)}
        description={t.confirmBody}
        confirmLabel={t.confirmLabel}
        onConfirm={() => {
          mutations.bulkDelete.mutate(selectedIds, {
            onSuccess: () => {
              setSelection(new Set());
            },
          });
        }}
      />
    </div>
  );
}

function buildQuery(view: TaskView, statusFilter: TaskStatusFilter, today: string): TaskQuery {
  if (view.kind === "completed") return { statuses: ["completed"], includeHistory: true };
  const query: TaskQuery = { includeHistory: statusFilter !== "open" };
  if (statusFilter === "open") query.statuses = OPEN_STATUSES;
  if (statusFilter === "completed") query.statuses = ["completed"];
  if (view.kind === "inbox") query.projectId = null;
  if (view.kind === "project") query.projectId = view.projectId;
  if (view.kind === "upcoming") query.dueFrom = today;
  return query;
}

function filterAndSort(
  tasks: readonly Task[],
  view: TaskView,
  search: string,
  sort: SortMode,
): Task[] {
  const needle = search.trim().toLowerCase();
  let out = tasks.filter((t) => t.status !== "cancelled");
  if (needle) {
    out = out.filter(
      (t) =>
        t.title.toLowerCase().includes(needle) ||
        (t.description ?? "").toLowerCase().includes(needle) ||
        t.tags.some((g) => g.toLowerCase().includes(needle)),
    );
  }
  const copy = [...out];
  if (view.kind === "completed" && sort === "manual")
    return copy.sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  switch (sort) {
    case "manual":
      return copy.sort((a, b) => a.sortOrder - b.sortOrder);
    case "due":
      return copy.sort(compareDue);
    case "priority":
      return copy.sort(comparePriority);
    case "created":
      return copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    case "title":
      return copy.sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
      );
  }
}

function groupByDueDate(tasks: readonly Task[]): { day: string; tasks: Task[] }[] {
  const map = new Map<string, Task[]>();
  for (const t of [...tasks].sort(compareDue)) {
    const key = t.dueDate ?? "no-date";
    const list = map.get(key) ?? [];
    list.push(t);
    map.set(key, list);
  }
  return [...map.entries()].map(([day, list]) => ({ day, tasks: list.sort(completedLast) }));
}

function emptyTitle(t: ListText, view: TaskView, filter: TaskStatusFilter, search: string): string {
  if (search) return t.empty.noMatch;
  if (view.kind === "completed") return t.empty.noCompleted;
  if (view.kind === "upcoming") return t.empty.noUpcoming;
  if (filter === "completed") return t.empty.noCompletedHere;
  return t.empty.allClear;
}

function emptyDescription(t: ListText, view: TaskView, search: string): string {
  if (search) return t.empty.tryOther;
  if (view.kind === "completed") return t.empty.finishHere;
  if (view.kind === "upcoming") return t.empty.giveDate;
  return t.empty.addAbove;
}
