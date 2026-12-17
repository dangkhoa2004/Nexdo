import { useMemo } from "react";
import { Link, useNavigate } from "react-router";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, CalendarClock, Play, Plus, Timer } from "lucide-react";
import { Button, Card, EmptyState, ProgressBar, Skeleton } from "@/components/ui/primitives";
import { useDashboardData, localToday, useTaskMutations } from "@/hooks/data";
import { useUiStore } from "@/stores/ui-store";
import { greeting, formatDuration, relativeDayLabel } from "@/lib/format";
import { addDays, dayIndex } from "@/domain/calendar-date";
import { isOverdue, compareDue, completedLast, isOpenStatus } from "@/domain/task-rules";
import { TaskRow } from "@/features/tasks/TaskRow";
import { useProjects } from "@/hooks/data";
import type { Task } from "@/domain/types";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { formatDate, formatInstant } from "@/lib/format";
import { useProfile } from "@/hooks/use-profile";

const messages = defineMessages({
  en: {
    loading: "Loading dashboard",
    errorTitle: "Dashboard could not load",
    errorBody: "Your data is safe. Try reopening the page.",
    greeting: (hello: string, name: string | null) => (name ? `${hello}, ${name}.` : `${hello}.`),
    nothingOpen: "Nothing open right now. Enjoy the quiet, or plan the next thing.",
    openSummary: (open: number, overdue: number) =>
      `${String(open)} open ${open === 1 ? "task" : "tasks"}${overdue > 0 ? `, ${String(overdue)} overdue` : ""}.`,
    quickAdd: "Quick add",
    overview: "Daily overview",
    total: "Total tasks",
    completed: "Completed",
    ofAll: (p: number) => `${String(p)}% of all tasks`,
    pending: "Pending",
    overdue: "Overdue",
    todaysTasks: "Today’s tasks",
    openMyDay: "Open My Day",
    nothingToday: "Nothing planned for today",
    nothingTodayBody: "Add tasks to My Day or give them today’s date.",
    addTask: "Add a task",
    dailyProgress: "Daily progress",
    done: (done: number, total: number) => `${String(done)}/${String(total)} done`,
    focus: "Focus",
    focusToday: (n: number, time: string) =>
      `${String(n)} session${n === 1 ? "" : "s"} · ${time} today`,
    noFocus: "No focus sessions yet today.",
    startFocus: "Start or resume focus",
    weekly: "Weekly activity",
    weekTotal: (n: number) => `${String(n)} completed in the last 7 days`,
    noWeek: "No completions this week yet",
    noWeekBody: "Completed tasks are counted here by day.",
    chartLabel: "Tasks completed per day for the last 7 days",
    upcoming: "Upcoming",
    noUpcoming: "Nothing due in the next 7 days.",
    overdueTag: "overdue",
    projects: "Projects",
    viewAll: "View all",
    noProjects: "Projects with tasks will show their progress here.",
    progress: (name: string) => `${name} progress`,
  },
  vi: {
    loading: "Đang tải tổng quan",
    errorTitle: "Không tải được trang tổng quan",
    errorBody: "Dữ liệu của bạn vẫn an toàn. Hãy thử mở lại trang.",
    greeting: (hello: string, name: string | null) => (name ? `${hello}, ${name}.` : `${hello}.`),
    nothingOpen: "Hiện không còn việc nào. Tận hưởng chút thư thả, hoặc lên kế hoạch tiếp theo.",
    openSummary: (open: number, overdue: number) =>
      `Còn ${String(open)} công việc${overdue > 0 ? `, ${String(overdue)} quá hạn` : ""}.`,
    quickAdd: "Thêm nhanh",
    overview: "Tổng quan trong ngày",
    total: "Tổng công việc",
    completed: "Đã hoàn thành",
    ofAll: (p: number) => `${String(p)}% tổng số công việc`,
    pending: "Chưa xong",
    overdue: "Quá hạn",
    todaysTasks: "Công việc hôm nay",
    openMyDay: "Mở Ngày của tôi",
    nothingToday: "Hôm nay chưa có kế hoạch",
    nothingTodayBody: "Thêm công việc vào Ngày của tôi hoặc đặt hạn là hôm nay.",
    addTask: "Thêm công việc",
    dailyProgress: "Tiến độ trong ngày",
    done: (done: number, total: number) => `Xong ${String(done)}/${String(total)}`,
    focus: "Tập trung",
    focusToday: (n: number, time: string) => `${String(n)} phiên · ${time} hôm nay`,
    noFocus: "Hôm nay chưa có phiên tập trung nào.",
    startFocus: "Bắt đầu hoặc tiếp tục tập trung",
    weekly: "Hoạt động trong tuần",
    weekTotal: (n: number) => `Hoàn thành ${String(n)} trong 7 ngày qua`,
    noWeek: "Tuần này chưa hoàn thành công việc nào",
    noWeekBody: "Công việc hoàn thành được đếm theo từng ngày tại đây.",
    chartLabel: "Số công việc hoàn thành mỗi ngày trong 7 ngày qua",
    upcoming: "Sắp tới",
    noUpcoming: "Không có việc đến hạn trong 7 ngày tới.",
    overdueTag: "quá hạn",
    projects: "Dự án",
    viewAll: "Xem tất cả",
    noProjects: "Dự án có công việc sẽ hiển thị tiến độ tại đây.",
    progress: (name: string) => `Tiến độ ${name}`,
  },
  zh: {
    loading: "正在加载概览",
    errorTitle: "无法加载概览",
    errorBody: "你的数据是安全的。请尝试重新打开页面。",
    greeting: (hello: string, name: string | null) => (name ? `${hello}，${name}。` : `${hello}。`),
    nothingOpen: "目前没有未完成的任务。享受片刻安静，或者规划下一件事。",
    openSummary: (open: number, overdue: number) =>
      `${String(open)} 个未完成任务${overdue > 0 ? `，${String(overdue)} 个已逾期` : ""}。`,
    quickAdd: "快速添加",
    overview: "今日概览",
    total: "任务总数",
    completed: "已完成",
    ofAll: (p: number) => `占全部任务的 ${String(p)}%`,
    pending: "未完成",
    overdue: "已逾期",
    todaysTasks: "今天的任务",
    openMyDay: "打开我的一天",
    nothingToday: "今天还没有计划",
    nothingTodayBody: "把任务添加到我的一天，或将截止日期设为今天。",
    addTask: "添加任务",
    dailyProgress: "今日进度",
    done: (done: number, total: number) => `已完成 ${String(done)}/${String(total)}`,
    focus: "专注",
    focusToday: (n: number, time: string) => `今天 ${String(n)} 次专注 · ${time}`,
    noFocus: "今天还没有专注记录。",
    startFocus: "开始或继续专注",
    weekly: "本周动态",
    weekTotal: (n: number) => `过去 7 天完成 ${String(n)} 个`,
    noWeek: "本周还没有完成的任务",
    noWeekBody: "完成的任务会按天统计在这里。",
    chartLabel: "过去 7 天每天完成的任务数",
    upcoming: "即将到来",
    noUpcoming: "未来 7 天没有到期的任务。",
    overdueTag: "已逾期",
    projects: "项目",
    viewAll: "查看全部",
    noProjects: "有任务的项目会在这里显示进度。",
    progress: (name: string) => `${name} 进度`,
  },
});

export function DashboardPage() {
  const today = localToday();
  const now = new Date();
  const navigate = useNavigate();
  const openQuickAdd = useUiStore((s) => s.openQuickAdd);
  const { data, isPending, isError } = useDashboardData(today);
  const { data: projects = [] } = useProjects(false);
  const mutations = useTaskMutations();
  const t = useMessages(messages);
  const { data: profile } = useProfile();

  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p] as const)), [projects]);

  // The dashboard has no detail panel of its own: opening a task goes to All tasks with it selected.
  const openTask = (id: string) => navigate(`/my-tasks/all?task=${encodeURIComponent(id)}`);

  if (isPending) {
    return (
      <div className="flex flex-col gap-6 px-8 py-7" aria-busy="true" aria-label={t.loading}>
        <Skeleton className="h-8 w-72" />
        <div className="grid grid-cols-4 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="px-8 py-7">
        <EmptyState icon={<BarChart3 size={20} />} title={t.errorTitle} description={t.errorBody} />
      </div>
    );
  }

  const { overview, allTasks, days, todays, progress, focusTotals, projectList } = data;
  // Today's plan = My Day entries for today plus tasks due today (completed ones included, so the
  // progress denominator is stable while the day's work gets done).
  const todayIds = new Set(todays.map((e) => e.taskId));
  const todayTasks = allTasks
    .filter((t) => t.status !== "cancelled" && (todayIds.has(t.id) || t.dueDate === today))
    .sort((a, b) => completedLast(a, b) || compareDue(a, b));
  const completionPercent = overview.total === 0 ? 0 : (overview.completed / overview.total) * 100;
  const planTotal = todayTasks.length;
  const planDone = todayTasks.filter((t) => t.status === "completed").length;
  const todayPercent = planTotal === 0 ? 0 : (planDone / planTotal) * 100;

  const upcoming = allTasks
    .filter(
      (t) =>
        isOpenStatus(t.status) &&
        t.dueDate !== null &&
        t.dueDate > today &&
        dayIndex(t.dueDate) - dayIndex(today) <= 7,
    )
    .sort(compareDue);
  const upcomingGroups = groupByDay(upcoming);

  const weekly = buildWeek(days, today);
  const weekTotal = weekly.reduce((sum, d) => sum + d.completed, 0);

  const projectRows = projectList
    .map((p) => {
      const pr = progress.find((x) => x.projectId === p.id);
      const total = pr?.total ?? 0;
      const completed = pr?.completed ?? 0;
      return { project: p, total, completed, percent: total === 0 ? 0 : (completed / total) * 100 };
    })
    .filter((row) => row.total > 0)
    .slice(0, 5);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="flex flex-col gap-6 px-8 py-7">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-text-secondary">
              {formatInstant(now, { weekday: "long", day: "numeric", month: "long" })}
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-text-primary">
              {t.greeting(greeting(now), profile?.name ?? null)}
            </h1>
            <p className="mt-2 text-sm text-text-secondary">
              {overview.pending === 0
                ? t.nothingOpen
                : t.openSummary(overview.pending, overview.overdue)}
            </p>
          </div>
          <Button variant="primary" onClick={openQuickAdd}>
            <Plus size={15} aria-hidden="true" /> {t.quickAdd}
          </Button>
        </header>

        <section aria-label={t.overview} className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <Metric label={t.total} value={overview.total} />
          <Metric
            label={t.completed}
            value={overview.completed}
            hint={t.ofAll(Math.round(completionPercent))}
          />
          <Metric label={t.pending} value={overview.pending} />
          <Metric
            label={t.overdue}
            value={overview.overdue}
            tone={overview.overdue > 0 ? "danger" : undefined}
          />
        </section>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Card className="flex flex-col gap-4 xl:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-text-primary">{t.todaysTasks}</h2>
              <Link to="/my-tasks/today" className="text-xs text-primary hover:underline">
                {t.openMyDay}
              </Link>
            </div>
            {todayTasks.length === 0 ? (
              <EmptyState
                icon={<CalendarClock size={20} />}
                title={t.nothingToday}
                description={t.nothingTodayBody}
                action={<Button onClick={openQuickAdd}>{t.addTask}</Button>}
              />
            ) : (
              <div className="flex flex-col gap-1" role="list">
                {todayTasks.slice(0, 8).map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    project={t.projectId ? projectById.get(t.projectId) : undefined}
                    today={today}
                    now={now}
                    selected={false}
                    onOpen={openTask}
                    onToggleComplete={(task) => {
                      mutations.setStatus.mutate({
                        id: task.id,
                        status: task.status === "completed" ? "todo" : "completed",
                      });
                    }}
                  />
                ))}
              </div>
            )}
          </Card>

          <div className="flex flex-col gap-6">
            <Card className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-text-primary">{t.dailyProgress}</h2>
                <span className="text-xs text-text-muted">{t.done(planDone, planTotal)}</span>
              </div>
              <p className="text-3xl font-semibold text-text-primary">
                {Math.round(todayPercent)}%
              </p>
              <ProgressBar value={todayPercent} label={t.dailyProgress} />
            </Card>

            <Card className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-text-primary">{t.focus}</h2>
                <Timer size={16} className="text-primary" aria-hidden="true" />
              </div>
              <p className="text-sm text-text-secondary">
                {focusTotals.sessions > 0
                  ? t.focusToday(focusTotals.sessions, formatDuration(focusTotals.focusMs))
                  : t.noFocus}
              </p>
              <Button variant="secondary" onClick={() => navigate("/focus")}>
                <Play size={14} aria-hidden="true" /> {t.startFocus}
              </Button>
            </Card>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <Card className="flex flex-col gap-3 xl:col-span-2">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-text-primary">{t.weekly}</h2>
              <span className="text-xs text-text-muted">{t.weekTotal(weekTotal)}</span>
            </div>
            {weekTotal === 0 ? (
              <EmptyState
                icon={<BarChart3 size={20} />}
                title={t.noWeek}
                description={t.noWeekBody}
              />
            ) : (
              <div className="h-52 w-full" role="img" aria-label={t.chartLabel}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weekly} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "var(--text-muted)", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: "var(--text-muted)", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--surface-hover)" }}
                      contentStyle={{
                        background: "var(--surface-elevated)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        color: "var(--text-primary)",
                      }}
                    />
                    <Bar
                      dataKey="completed"
                      name={t.completed}
                      fill="var(--primary)"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card className="flex flex-col gap-4">
            <h2 className="text-sm font-semibold text-text-primary">{t.upcoming}</h2>
            {upcomingGroups.length === 0 ? (
              <p className="text-sm text-text-secondary">{t.noUpcoming}</p>
            ) : (
              <div className="flex flex-col gap-3">
                {upcomingGroups.map((g) => (
                  <div key={g.day}>
                    <p className="text-xs font-semibold tracking-wide text-text-secondary uppercase">
                      {relativeDayLabel(g.day, today)}
                    </p>
                    <ul className="mt-1 flex flex-col gap-1">
                      {g.tasks.map((task) => (
                        <li key={task.id}>
                          <button
                            type="button"
                            onClick={() => openTask(task.id)}
                            className="w-full truncate rounded-md px-2 py-1 text-left text-sm text-text-primary hover:bg-surface-elevated"
                          >
                            {task.title}
                            {isOverdue(task, now, today) ? (
                              <span className="ml-2 text-xs text-danger">{t.overdueTag}</span>
                            ) : null}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <Card className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-text-primary">{t.projects}</h2>
            <Link to="/projects" className="text-xs text-primary hover:underline">
              {t.viewAll}
            </Link>
          </div>
          {projectRows.length === 0 ? (
            <p className="text-sm text-text-secondary">{t.noProjects}</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {projectRows.map((row) => (
                <Link
                  key={row.project.id}
                  to={`/projects/${row.project.id}`}
                  className="flex flex-col gap-2 rounded-xl border border-border p-4 hover:bg-surface-elevated"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: row.project.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-sm font-medium text-text-primary">
                      {row.project.name}
                    </span>
                  </div>
                  <ProgressBar value={row.percent} label={t.progress(row.project.name)} />
                  <span className="text-xs text-text-muted">
                    {t.done(row.completed, row.total)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: number;
  hint?: string;
  tone?: "danger";
}) {
  return (
    <Card className="flex flex-col gap-1">
      <span className="text-xs text-text-secondary">{label}</span>
      <span
        className={`text-2xl font-semibold ${tone === "danger" ? "text-danger" : "text-text-primary"}`}
      >
        {value}
      </span>
      {hint ? <span className="text-xs text-text-muted">{hint}</span> : null}
    </Card>
  );
}

function buildWeek(days: { day: string; completed: number }[], today: string) {
  const byDay = new Map(days.map((d) => [d.day, d.completed] as const));
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    const label = formatDate(day, { weekday: "short" });
    return { day, label, completed: byDay.get(day) ?? 0 };
  });
}

function groupByDay(tasks: Task[]): { day: string; tasks: Task[] }[] {
  const map = new Map<string, Task[]>();
  for (const t of tasks) {
    const key = t.dueDate ?? "";
    const list = map.get(key) ?? [];
    list.push(t);
    map.set(key, list);
  }
  return [...map.entries()].map(([day, list]) => ({ day, tasks: list }));
}
