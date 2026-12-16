import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Timer } from "lucide-react";
import { Card, EmptyState, PageHeader, ProgressBar, Skeleton } from "@/components/ui/primitives";
import { useStatistics, localToday } from "@/hooks/data";
import { addDays } from "@/domain/calendar-date";
import { formatDate, formatDuration } from "@/lib/format";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { FocusReport } from "@/features/planning/FocusReport";

const messages = defineMessages({
  en: {
    errorTitle: "Statistics could not load",
    errorBody: "Your data is unchanged. Try again in a moment.",
    title: "Statistics",
    subtitle: (open: number) => `Based on your recorded activity. Open tasks: ${String(open)}.`,
    completionSummary: "Completion summary",
    today: "Completed today",
    week: "Completed, last 7 days",
    month: "Completed this month",
    overdue: "Overdue now",
    focusSummary: "Focus summary",
    focusTime: "Focus time, last 30 days",
    focusSessions: "Focus sessions, last 30 days",
    trend: "Completion trend (30 days)",
    noCompletions: "No completions in the last 30 days",
    noCompletionsBody: "Complete a task and it will show up on this trend.",
    trendLabel: "Tasks completed per day over the last 30 days",
    completed: "Completed",
    focusActivity: "Focus activity (minutes per day)",
    noFocus: "No focus sessions yet",
    noFocusBody: "Completed focus blocks are recorded here by day.",
    focusLabel: "Focus minutes per day over the last 30 days",
    focusMinutes: "Focus minutes",
    projectProgress: "Project progress",
    noProjects: "Create a project and add tasks to see progress here.",
    progress: (name: string) => `${name} progress`,
  },
  vi: {
    errorTitle: "Không tải được thống kê",
    errorBody: "Dữ liệu không bị thay đổi. Hãy thử lại sau.",
    title: "Thống kê",
    subtitle: (open: number) =>
      `Dựa trên hoạt động đã ghi nhận. Công việc chưa xong: ${String(open)}.`,
    completionSummary: "Tóm tắt hoàn thành",
    today: "Hoàn thành hôm nay",
    week: "Hoàn thành, 7 ngày qua",
    month: "Hoàn thành tháng này",
    overdue: "Đang quá hạn",
    focusSummary: "Tóm tắt tập trung",
    focusTime: "Thời gian tập trung, 30 ngày qua",
    focusSessions: "Số phiên tập trung, 30 ngày qua",
    trend: "Xu hướng hoàn thành (30 ngày)",
    noCompletions: "Không có công việc hoàn thành trong 30 ngày qua",
    noCompletionsBody: "Hoàn thành một công việc để thấy nó trên biểu đồ.",
    trendLabel: "Số công việc hoàn thành mỗi ngày trong 30 ngày qua",
    completed: "Hoàn thành",
    focusActivity: "Hoạt động tập trung (phút mỗi ngày)",
    noFocus: "Chưa có phiên tập trung",
    noFocusBody: "Các phiên tập trung đã xong được ghi lại theo ngày tại đây.",
    focusLabel: "Số phút tập trung mỗi ngày trong 30 ngày qua",
    focusMinutes: "Phút tập trung",
    projectProgress: "Tiến độ dự án",
    noProjects: "Tạo dự án và thêm công việc để xem tiến độ tại đây.",
    progress: (name: string) => `Tiến độ ${name}`,
  },
  zh: {
    errorTitle: "无法加载统计",
    errorBody: "你的数据没有变化。请稍后再试。",
    title: "统计",
    subtitle: (open: number) => `基于已记录的活动。未完成任务：${String(open)}。`,
    completionSummary: "完成概况",
    today: "今天完成",
    week: "过去 7 天完成",
    month: "本月完成",
    overdue: "当前逾期",
    focusSummary: "专注概况",
    focusTime: "过去 30 天专注时长",
    focusSessions: "过去 30 天专注次数",
    trend: "完成趋势（30 天）",
    noCompletions: "过去 30 天没有完成的任务",
    noCompletionsBody: "完成一个任务后，它会出现在趋势图中。",
    trendLabel: "过去 30 天每天完成的任务数",
    completed: "已完成",
    focusActivity: "专注动态（每天分钟数）",
    noFocus: "还没有专注记录",
    noFocusBody: "完成的专注时段会按天记录在这里。",
    focusLabel: "过去 30 天每天的专注分钟数",
    focusMinutes: "专注分钟",
    projectProgress: "项目进度",
    noProjects: "创建项目并添加任务即可在此查看进度。",
    progress: (name: string) => `${name} 进度`,
  },
});

const WINDOW_DAYS = 30;

export function StatisticsPage() {
  const today = localToday();
  const { data, isPending, isError } = useStatistics(today);
  const t = useMessages(messages);

  const series = useMemo(() => {
    if (!data) return [];
    const trend = new Map(data.trend.map((d) => [d.day, d.completed] as const));
    const focus = new Map(data.focusDaily.map((d) => [d.day, d.focusMs] as const));
    return Array.from({ length: WINDOW_DAYS }, (_, i) => {
      const day = addDays(today, i - (WINDOW_DAYS - 1));
      return {
        day,
        label: formatDate(day, { day: "numeric", month: "short" }),
        completed: trend.get(day) ?? 0,
        focusMinutes: Math.round((focus.get(day) ?? 0) / 60_000),
      };
    });
  }, [data, today]);

  if (isPending) {
    return (
      <div className="flex flex-col gap-6 px-8 py-7" aria-busy="true">
        <Skeleton className="h-8 w-60" />
        <div className="grid grid-cols-4 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-72" />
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

  const { counts, overview, focusTotals, projectProgress, projectList, open } = data;
  const hasAnyCompletion = series.some((d) => d.completed > 0);
  const hasAnyFocus = focusTotals.sessions > 0;
  const overdueNow = overview.overdue;
  const projectRows = projectList
    .filter((p) => !p.archived)
    .map((p) => {
      const pr = projectProgress.find((x) => x.projectId === p.id);
      const total = pr?.total ?? 0;
      const completed = pr?.completed ?? 0;
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        total,
        completed,
        percent: total === 0 ? 0 : (completed / total) * 100,
      };
    });

  return (
    <div className="flex h-full min-h-0 flex-col gap-6 overflow-y-auto px-8 py-7">
      <PageHeader title={t.title} subtitle={t.subtitle(open.length)} />

      <section aria-label={t.completionSummary} className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label={t.today} value={counts.today} />
        <Stat label={t.week} value={counts.week} />
        <Stat label={t.month} value={counts.month} />
        <Stat label={t.overdue} value={overdueNow} tone={overdueNow > 0 ? "danger" : undefined} />
      </section>

      <section aria-label={t.focusSummary} className="grid grid-cols-2 gap-4">
        <Stat
          label={t.focusTime}
          value={formatDuration(focusTotals.focusMs)}
          icon={<Timer size={14} aria-hidden="true" />}
        />
        <Stat label={t.focusSessions} value={focusTotals.sessions} />
      </section>
      <section id="focus-report">
        <FocusReport />
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-text-primary">{t.trend}</h2>
          {!hasAnyCompletion ? (
            <EmptyState
              icon={<BarChart3 size={20} />}
              title={t.noCompletions}
              description={t.noCompletionsBody}
            />
          ) : (
            <div className="h-64" role="img" aria-label={t.trendLabel}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    interval={4}
                    tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line
                    type="monotone"
                    dataKey="completed"
                    name={t.completed}
                    stroke="var(--primary)"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-text-primary">{t.focusActivity}</h2>
          {!hasAnyFocus ? (
            <EmptyState icon={<Timer size={20} />} title={t.noFocus} description={t.noFocusBody} />
          ) : (
            <div className="h-64" role="img" aria-label={t.focusLabel}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="label"
                    interval={4}
                    tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip cursor={{ fill: "var(--surface-hover)" }} contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="focusMinutes"
                    name={t.focusMinutes}
                    fill="var(--accent-pink)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <Card className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-text-primary">{t.projectProgress}</h2>
        {projectRows.length === 0 ? (
          <p className="text-sm text-text-secondary">{t.noProjects}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {projectRows.map((p) => (
              <li key={p.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-text-primary">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: p.color }}
                      aria-hidden="true"
                    />
                    {p.name}
                  </span>
                  <span className="text-xs text-text-muted">
                    {p.completed}/{p.total} · {Math.round(p.percent)}%
                  </span>
                </div>
                <ProgressBar value={p.percent} label={t.progress(p.name)} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

const tooltipStyle = {
  background: "var(--surface-elevated)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  color: "var(--text-primary)",
};

function Stat({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: number | string;
  tone?: "danger";
  icon?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-1">
      <span className="flex items-center gap-1.5 text-xs text-text-secondary">
        {icon}
        {label}
      </span>
      <span
        className={`text-2xl font-semibold ${tone === "danger" ? "text-danger" : "text-text-primary"}`}
      >
        {value}
      </span>
    </Card>
  );
}
