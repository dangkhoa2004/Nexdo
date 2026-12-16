import { useMemo } from "react";
import { Coffee, Pause, Play, RotateCcw, SkipForward, Timer } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { useSettings } from "@/hooks/use-settings";
import { useFocusHistory, useTasks, localToday } from "@/hooks/data";
import { useFocusTimer, type FocusDurations } from "./use-focus-timer";
import { formatClock, formatDuration } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useRepos } from "@/app/repo-context";
import { useQuery } from "@tanstack/react-query";
import { OPEN_STATUSES, type FocusKind } from "@/domain/types";

import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { formatInstant } from "@/lib/format";

const messages = defineMessages({
  en: {
    kinds: {
      focus: "Focus",
      short_break: "Short break",
      long_break: "Long break",
    } satisfies Record<FocusKind, string>,
    title: "Focus",
    subtitle: "Work in timed blocks, then take a real break.",
    sessionType: "Session type",
    remaining: (kind: string, time: string) => `${kind} remaining ${time}`,
    ready: "Ready",
    inProgress: "In progress",
    paused: "Paused",
    pause: "Pause",
    resume: "Resume",
    start: "Start",
    reset: "Reset",
    skipBreak: "Skip break",
    linkedTask: "Linked task (optional)",
    noTask: "No task",
    cycle: (n: number, every: number) =>
      `Cycle: ${String(n)} of ${String(every)} focus blocks · a long break follows every ${String(every)}.`,
    today: "Today",
    sessions: "focus sessions",
    focusedTime: (t: string) => `${t} of focused time`,
    durations: "Durations",
    durationsBody: (f: number, s: number, l: number) =>
      `Focus ${String(f)} min · Short break ${String(s)} min · Long break ${String(l)} min. Change these in Settings.`,
    history: "Session history",
    noSessions: "No sessions yet",
    noSessionsBody: "Completed and abandoned sessions appear here.",
    historyLabel: "Focus session history",
    completed: "Completed",
    abandoned: "Abandoned",
  },
  vi: {
    kinds: { focus: "Tập trung", short_break: "Nghỉ ngắn", long_break: "Nghỉ dài" },
    title: "Tập trung",
    subtitle: "Làm việc theo từng khung giờ, rồi nghỉ ngơi thật sự.",
    sessionType: "Loại phiên",
    remaining: (kind: string, time: string) => `${kind} còn lại ${time}`,
    ready: "Sẵn sàng",
    inProgress: "Đang chạy",
    paused: "Tạm dừng",
    pause: "Tạm dừng",
    resume: "Tiếp tục",
    start: "Bắt đầu",
    reset: "Đặt lại",
    skipBreak: "Bỏ qua giờ nghỉ",
    linkedTask: "Công việc liên kết (không bắt buộc)",
    noTask: "Không có công việc",
    cycle: (n: number, every: number) =>
      `Chu kỳ: ${String(n)}/${String(every)} phiên tập trung · cứ ${String(every)} phiên sẽ có một lần nghỉ dài.`,
    today: "Hôm nay",
    sessions: "phiên tập trung",
    focusedTime: (t: string) => `${t} thời gian tập trung`,
    durations: "Thời lượng",
    durationsBody: (f: number, s: number, l: number) =>
      `Tập trung ${String(f)} phút · Nghỉ ngắn ${String(s)} phút · Nghỉ dài ${String(l)} phút. Có thể đổi trong Cài đặt.`,
    history: "Lịch sử phiên",
    noSessions: "Chưa có phiên nào",
    noSessionsBody: "Các phiên đã xong hoặc bỏ dở sẽ hiện ở đây.",
    historyLabel: "Lịch sử phiên tập trung",
    completed: "Hoàn thành",
    abandoned: "Bỏ dở",
  },
  zh: {
    kinds: { focus: "专注", short_break: "短休息", long_break: "长休息" },
    title: "专注",
    subtitle: "分段专注工作，然后好好休息。",
    sessionType: "时段类型",
    remaining: (kind: string, time: string) => `${kind}剩余 ${time}`,
    ready: "就绪",
    inProgress: "进行中",
    paused: "已暂停",
    pause: "暂停",
    resume: "继续",
    start: "开始",
    reset: "重置",
    skipBreak: "跳过休息",
    linkedTask: "关联任务（可选）",
    noTask: "无任务",
    cycle: (n: number, every: number) =>
      `周期：第 ${String(n)}/${String(every)} 个专注时段 · 每 ${String(every)} 个后进行一次长休息。`,
    today: "今天",
    sessions: "次专注",
    focusedTime: (t: string) => `专注时长 ${t}`,
    durations: "时长",
    durationsBody: (f: number, s: number, l: number) =>
      `专注 ${String(f)} 分钟 · 短休息 ${String(s)} 分钟 · 长休息 ${String(l)} 分钟。可在设置中修改。`,
    history: "专注记录",
    noSessions: "还没有记录",
    noSessionsBody: "已完成和中途放弃的时段会显示在这里。",
    historyLabel: "专注时段记录",
    completed: "已完成",
    abandoned: "已放弃",
  },
});

export function FocusPage() {
  const { data: settings, isPending } = useSettings();
  const durations = useMemo<FocusDurations | null>(() => {
    if (!settings) return null;
    return {
      focusMs: settings.focusDurationMin * 60_000,
      shortMs: settings.shortBreakMin * 60_000,
      longMs: settings.longBreakMin * 60_000,
      longEvery: settings.longBreakEvery,
      notify: settings.focusNotifications,
    };
  }, [settings]);

  if (isPending || !durations) {
    return (
      <div className="px-8 py-7" aria-busy="true">
        <Skeleton className="h-64" />
      </div>
    );
  }
  return <FocusView durations={durations} />;
}

function FocusView({ durations }: { durations: FocusDurations }) {
  const timer = useFocusTimer(durations);
  const { data: history = [] } = useFocusHistory();
  const { focus } = useRepos();
  const today = localToday();
  const { data: totals } = useQuery({
    queryKey: ["focus", "totals", today],
    queryFn: () => focus.totals(today, today),
  });
  const { data: openTasks = [] } = useTasks({ statuses: [...OPEN_STATUSES] });

  const progress = timer.durationMs > 0 ? Math.min(1, timer.elapsedMs / timer.durationMs) : 0;
  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  const isBreak = timer.kind !== "focus";
  const running = timer.status === "running";
  const paused = timer.status === "paused";
  const t = useMessages(messages);
  const KIND_LABEL = t.kinds;

  return (
    <div className="flex h-full min-h-0 flex-col gap-6 overflow-y-auto px-8 py-7">
      <PageHeader title={t.title} subtitle={t.subtitle} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="flex flex-col items-center gap-6 py-8 xl:col-span-2">
          <SegmentedControl
            label={t.sessionType}
            value={timer.kind}
            disabled={running}
            options={(["focus", "short_break", "long_break"] as FocusKind[]).map((k) => ({
              value: k,
              label: KIND_LABEL[k],
            }))}
            onChange={(k) => {
              timer.chooseKind(k);
            }}
          />

          <div
            className="relative flex h-[280px] w-[280px] items-center justify-center"
            role="timer"
            aria-live="off"
            aria-label={t.remaining(KIND_LABEL[timer.kind], formatClock(timer.remainingMs))}
          >
            <svg
              width="280"
              height="280"
              viewBox="0 0 280 280"
              className="absolute inset-0 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="140"
                cy="140"
                r={radius}
                fill="none"
                stroke="var(--surface-elevated)"
                strokeWidth="10"
              />
              <circle
                cx="140"
                cy="140"
                r={radius}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - progress)}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <div className="flex flex-col items-center gap-1">
              <span className="text-5xl font-semibold tabular-nums text-text-primary">
                {formatClock(timer.remainingMs)}
              </span>
              <span className="text-xs text-text-secondary">
                {timer.status === "idle" ? t.ready : running ? t.inProgress : t.paused}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {running ? (
              <Button variant="primary" size="md" onClick={timer.pause}>
                <Pause size={15} aria-hidden="true" /> {t.pause}
              </Button>
            ) : (
              <Button variant="primary" size="md" onClick={timer.start} disabled={!timer.loaded}>
                <Play size={15} aria-hidden="true" /> {paused ? t.resume : t.start}
              </Button>
            )}
            <Button
              size="md"
              onClick={() => void timer.reset()}
              disabled={timer.status === "idle" && timer.elapsedMs === 0}
            >
              <RotateCcw size={15} aria-hidden="true" /> {t.reset}
            </Button>
            {isBreak ? (
              <Button size="md" variant="ghost" onClick={() => void timer.skipBreak()}>
                <SkipForward size={15} aria-hidden="true" /> {t.skipBreak}
              </Button>
            ) : null}
          </div>

          <label className="flex w-full max-w-sm flex-col gap-1.5 text-xs text-text-secondary">
            {t.linkedTask}
            <Select
              value={timer.taskId ?? ""}
              disabled={running}
              onChange={(e) => {
                timer.setTask(e.target.value === "" ? null : e.target.value);
              }}
            >
              <option value="">{t.noTask}</option>
              {openTasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
            </Select>
          </label>

          <p className="text-xs text-text-muted">
            {t.cycle(timer.cycleFocus, durations.longEvery)}
          </p>
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-text-primary">{t.today}</h2>
            <div className="flex items-center gap-3">
              <Timer size={18} className="text-primary" aria-hidden="true" />
              <div>
                <p className="text-2xl font-semibold text-text-primary">{totals?.sessions ?? 0}</p>
                <p className="text-xs text-text-secondary">{t.sessions}</p>
              </div>
            </div>
            <p className="text-sm text-text-secondary">
              {t.focusedTime(formatDuration(totals?.focusMs ?? 0))}
            </p>
          </Card>
          <Card className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-text-primary">{t.durations}</h2>
            <p className="text-xs text-text-secondary">
              {t.durationsBody(
                Math.round(durations.focusMs / 60_000),
                Math.round(durations.shortMs / 60_000),
                Math.round(durations.longMs / 60_000),
              )}
            </p>
            <Coffee size={16} className="text-text-muted" aria-hidden="true" />
          </Card>
        </div>
      </div>

      <Card className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-text-primary">{t.history}</h2>
        {history.length === 0 ? (
          <EmptyState
            icon={<Timer size={20} />}
            title={t.noSessions}
            description={t.noSessionsBody}
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border" aria-label={t.historyLabel}>
            {history.slice(0, 15).map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 py-2 text-sm">
                <span className="text-text-primary">{KIND_LABEL[s.kind]}</span>
                <span className="text-text-secondary">{formatDuration(s.elapsedMs)}</span>
                <span
                  className={cn(
                    "text-xs",
                    s.outcome === "completed" ? "text-success" : "text-text-muted",
                  )}
                >
                  {s.outcome === "completed" ? t.completed : t.abandoned}
                </span>
                <span className="text-xs text-text-muted">
                  {formatInstant(s.endedAt, {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
