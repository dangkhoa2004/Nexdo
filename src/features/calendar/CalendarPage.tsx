import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
  type WheelEvent,
} from "react";
import { useSearchParams } from "react-router";
import { Cake, CalendarDays, ChevronLeft, ChevronRight, Clock, Plus } from "lucide-react";
import { useProfile } from "@/hooks/use-profile";
import {
  Button,
  ConfirmDialog,
  Dialog,
  IconButton,
  SegmentedControl,
  Skeleton,
} from "@/components/ui/primitives";
import { useProjects, useTaskMutations, useTasks, localToday } from "@/hooks/data";
import { CalendarTaskMenu, type CalendarTaskActions } from "./CalendarTaskMenu";
import { taskMessages } from "@/features/tasks/messages";
import { useSettings } from "@/hooks/use-settings";
import { addDays, isDateOnly, weekdayOf } from "@/domain/calendar-date";
import { occurrencesInRange } from "@/domain/recurrence";
import { compareDue, completedLast, isOverdue } from "@/domain/task-rules";
import { TaskForm } from "@/features/tasks/TaskForm";
import { DetailAside } from "@/components/layout/DetailAside";
import { TaskDetailPanel } from "@/features/tasks/TaskDetailPanel";
import { cn } from "@/lib/cn";
import { formatDate, relativeDayLabel, timeRange } from "@/lib/format";
import { CategoryIcon } from "@/features/tasks/categories";
import { common } from "@/i18n/common";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import type { Project, Task } from "@/domain/types";
import { vietnamHoliday } from "@/domain/vietnam-holidays";
import { activeLanguage } from "@/i18n/core";
import type { TaskQuery } from "@/infrastructure/repositories/task-repository";

type CalendarMode = "day" | "week" | "month";
const MODES: CalendarMode[] = ["day", "week", "month"];

const messages = defineMessages({
  en: {
    modes: { day: "Day", week: "Week", month: "Month" } satisfies Record<CalendarMode, string>,
    view: "Calendar view",
    today: "Today",
    previous: { day: "Previous day", week: "Previous week", month: "Previous month" },
    next: { day: "Next day", week: "Next week", month: "Next month" },
    loading: "Loading calendar",
    birthday: "Your birthday",
    month: "Month",
    week: "Week",
    more: (n: number) => `${String(n)} more`,
    dayLabel: (date: string, n: number) => `${date}, ${String(n)} task${n === 1 ? "" : "s"}`,
    newTask: "New task",
    newTaskOn: (date: string) => `New task on ${date}`,
    due: (day: string) => `Due ${day}`,
    noTasks: "No tasks",
    newTaskThisDay: "New task on this day",
    anyTime: "Any time",
    scheduled: "Scheduled",
    nothingDue: "Nothing due on this day.",
    overdue: "(overdue)",
    details: "Task details",
    openDay: (date: string) => `Open ${date}`,
  },
  vi: {
    modes: { day: "Ngày", week: "Tuần", month: "Tháng" },
    view: "Chế độ xem lịch",
    today: "Hôm nay",
    previous: { day: "Ngày trước", week: "Tuần trước", month: "Tháng trước" },
    next: { day: "Ngày sau", week: "Tuần sau", month: "Tháng sau" },
    loading: "Đang tải lịch",
    birthday: "Sinh nhật của bạn",
    month: "Tháng",
    week: "Tuần",
    more: (n: number) => `${String(n)} mục khác`,
    dayLabel: (date: string, n: number) => `${date}, ${String(n)} công việc`,
    newTask: "Công việc mới",
    newTaskOn: (date: string) => `Công việc mới vào ${date}`,
    due: (day: string) => `Đến hạn ${day}`,
    noTasks: "Không có công việc",
    newTaskThisDay: "Thêm công việc vào ngày này",
    anyTime: "Cả ngày",
    scheduled: "Có giờ cụ thể",
    nothingDue: "Không có việc đến hạn vào ngày này.",
    overdue: "(quá hạn)",
    details: "Chi tiết công việc",
    openDay: (date: string) => `Mở ${date}`,
  },
  zh: {
    modes: { day: "日", week: "周", month: "月" },
    view: "日历视图",
    today: "今天",
    previous: { day: "前一天", week: "上一周", month: "上个月" },
    next: { day: "后一天", week: "下一周", month: "下个月" },
    loading: "正在加载日历",
    birthday: "你的生日",
    month: "月",
    week: "周",
    more: (n: number) => `还有 ${String(n)} 项`,
    dayLabel: (date: string, n: number) => `${date}，${String(n)} 个任务`,
    newTask: "新建任务",
    newTaskOn: (date: string) => `在 ${date} 新建任务`,
    due: (day: string) => `截止 ${day}`,
    noTasks: "没有任务",
    newTaskThisDay: "在这一天新建任务",
    anyTime: "全天",
    scheduled: "定时",
    nothingDue: "这一天没有到期的任务。",
    overdue: "（已逾期）",
    details: "任务详情",
    openDay: (date: string) => `打开 ${date}`,
  },
});

type CalendarText = (typeof messages)["en"];

interface ItemContext {
  birthDate?: string;
  now: Date;
  today: string;
  projects: Map<string, Project>;
  selected: string | null;
  onTask: (id: string) => void;
  actions: CalendarTaskActions;
  drag: DayDrag;
}

function isBirthday(day: string, birthDate?: string) {
  if (!birthDate || day < birthDate) return false;
  const anniversary = day.slice(0, 4) + birthDate.slice(4);
  // Observe February 29 on February 28 in non-leap years.
  return (
    day === anniversary ||
    (birthDate.endsWith("-02-29") && day.endsWith("-02-28") && !isDateOnly(anniversary))
  );
}

function BirthdayBadge({ label }: { label: string }) {
  return (
    <span
      title={label}
      className="inline-flex h-[22px] max-w-full shrink-0 items-center gap-1 rounded-md bg-pink-500/15 px-2 text-xs font-medium text-text-primary"
    >
      <Cake size={15} className="shrink-0 text-pink-500" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </span>
  );
}

/** Dragging a task onto another day moves it there and keeps its time. */
interface DayDrag {
  /** The task being dragged. */
  occurrence: Task | null;
  /** The day under the pointer while dragging. */
  overDay: string | null;
  start: (task: Task) => void;
  end: () => void;
  /**
   * Where an all-day bar would land in the day under the pointer: before the bar with this id,
   * or after the last bar when null. Null overall when nothing is being reordered.
   */
  insert: { day: string; before: string | null } | null;
  /** Handlers for a day cell that accepts drops. */
  target: (day: string) => {
    onDragOver: (e: DragEvent) => void;
    onDragLeave: (e: DragEvent) => void;
    onDrop: (e: DragEvent) => void;
  };
}

const DRAG_TYPE = "application/x-nexdo-task";
/** Touchpad scrolling sends many small deltas: this much scrolling turns one page. */
const TOUCHPAD_PAGE = 160;
const DROP_HIGHLIGHT =
  "bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--primary)_60%,transparent)]";

export function CalendarPage() {
  const today = localToday();
  const t = useMessages(messages);
  const { data: settings } = useSettings();
  const { data: profile } = useProfile();
  const { data: projectList = [] } = useProjects(true);
  const [params, setParams] = useSearchParams();
  const mode: CalendarMode = MODES.includes(params.get("view") as CalendarMode)
    ? (params.get("view") as CalendarMode)
    : "month";
  const rawDate = params.get("date") ?? today;
  const anchor = isDateOnly(rawDate) ? rawDate : today;
  const weekStart: 0 | 1 = settings?.weekStart ?? 1;
  const selectedTaskId = params.get("task");
  const [creating, setCreating] = useState<string | null>(null);

  const range = useMemo(() => visibleRange(mode, anchor, weekStart), [mode, anchor, weekStart]);
  const query: TaskQuery = useMemo(
    () => ({ dueFrom: range.from, dueTo: range.to, includeRecurring: true, includeHistory: true }),
    [range],
  );
  const { data: tasks, isPending } = useTasks(query, { keepPrevious: true });

  // Which way the shown range moved, so the grid slides in from that side. Updated during render
  // (state derived from a changing value) so the first frame of the new range already animates.
  const [shown, setShown] = useState({ mode, from: range.from, slide: "" });
  if (shown.mode !== mode || shown.from !== range.from) {
    setShown({
      mode,
      from: range.from,
      slide:
        shown.mode !== mode
          ? "animate-enter"
          : range.from > shown.from
            ? "animate-slide-next"
            : "animate-slide-prev",
    });
  }
  const projects = useMemo(
    () => new Map(projectList.map((p) => [p.id, p] as const)),
    [projectList],
  );

  const byDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    const add = (day: string, item: Task) => {
      const list = map.get(day) ?? [];
      list.push(item);
      map.set(day, list);
    };
    for (const task of tasks ?? []) {
      if (!task.dueDate || task.status === "cancelled") continue;
      if (task.status === "completed" || !task.recurrence || !task.recurrenceAnchor) {
        add(task.dueDate, task);
        continue;
      }
      // A repeating task shows every occurrence in the visible range; only the stored one is real.
      for (const day of occurrencesInRange(
        task.recurrence,
        task.recurrenceAnchor,
        task.dueDate,
        range.from,
        range.to,
      )) {
        add(day, day === task.dueDate ? task : { ...task, dueDate: day, repeatInstance: true });
      }
    }
    for (const list of map.values()) list.sort(compareCalendarItems);
    return map;
  }, [tasks, range]);

  // Page turns that are on their way to the URL. Fast scrolling sends several wheel events before
  // the page re-renders, so each turn counts from the last target, not from the shown date.
  const pending = useRef<string | null>(null);
  useEffect(() => {
    if (pending.current === anchor) pending.current = null;
  }, [anchor]);
  const go = (date: string, nextMode: CalendarMode = mode) => {
    pending.current = null;
    const next = new URLSearchParams(params);
    next.set("view", nextMode);
    next.set("date", date);
    next.delete("task");
    setParams(next);
  };
  const step = (dir: -1 | 1) => {
    const from = pending.current ?? anchor;
    let target: string;
    if (mode === "month") {
      const [y, m] = from.split("-").map(Number) as [number, number];
      const d = new Date(y, m - 1 + dir, 1);
      target = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
    } else {
      target = addDays(from, dir * (mode === "day" ? 1 : 7));
    }
    go(target);
    pending.current = target;
  };

  // Scrolling the wheel over the calendar turns the page: down for the next month, week or day,
  // up for the previous one. Every mouse-wheel notch turns one page at once; a touchpad turns a
  // page per TOUCHPAD_PAGE of scrolling. A list inside a day that can still scroll keeps the wheel
  // until it reaches its end.
  const wheel = useRef({ total: 0, lastEvent: 0 });
  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.deltaY === 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    for (
      let el = e.target as HTMLElement | null;
      el && el !== e.currentTarget;
      el = el.parentElement
    ) {
      const scrollable =
        el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY);
      if (!scrollable) continue;
      const atTop = el.scrollTop <= 0;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
      if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBottom)) return;
    }
    const dir = e.deltaY > 0 ? 1 : -1;
    // A mouse wheel moves in notches (about 100 each, or in lines); a touchpad in small steps.
    if (e.deltaMode !== 0 || Math.abs(e.deltaY) >= 50) {
      wheel.current.total = 0;
      step(dir);
      return;
    }
    const now = performance.now();
    const w = wheel.current;
    const sameGesture = now - w.lastEvent < 300 && Math.sign(w.total) !== -dir;
    w.total = sameGesture ? w.total + e.deltaY : e.deltaY;
    w.lastEvent = now;
    while (Math.abs(w.total) >= TOUCHPAD_PAGE) {
      step(dir);
      w.total -= dir * TOUCHPAD_PAGE;
    }
  };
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

  const mutations = useTaskMutations();
  const detailText = useMessages(taskMessages).detail;
  const [pendingDelete, setPendingDelete] = useState<Task | null>(null);
  const dragging = useRef<Task | null>(null);
  const [dragged, setDragged] = useState<Task | null>(null);
  const [overDay, setOverDay] = useState<string | null>(null);
  const [insertAt, setInsertAt] = useState<{ day: string; before: string | null } | null>(null);

  const ctx: ItemContext = {
    birthDate: profile?.birthDate,
    now: new Date(),
    today,
    projects,
    selected: selectedTaskId,
    onTask: openTask,
    actions: {
      onOpen: openTask,
      onToggleDone: (task) => {
        mutations.setStatus.mutate({
          id: task.id,
          status: task.status === "completed" ? "todo" : "completed",
        });
      },
      onDuplicate: (id) => {
        void mutations.duplicate.mutateAsync(id).then((copy) => {
          openTask(copy.id);
        });
      },
      onDelete: setPendingDelete,
    },
    drag: {
      occurrence: dragged,
      overDay,
      insert: insertAt,
      start: (task) => {
        dragging.current = task;
        setDragged(task);
      },
      end: () => {
        dragging.current = null;
        setDragged(null);
        setOverDay(null);
        setInsertAt(null);
      },
      target: (day) => ({
        onDragOver: (e) => {
          const task = dragging.current;
          if (!task) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (overDay !== day) setOverDay(day);
          if (!canReorderBar(task)) {
            setInsertAt(null);
            return;
          }
          const before = barBefore(e.currentTarget, e.clientY);
          setInsertAt((prev) =>
            prev?.day === day && prev.before === before ? prev : { day, before },
          );
        },
        onDragLeave: (e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setOverDay((d) => (d === day ? null : d));
            setInsertAt((prev) => (prev?.day === day ? null : prev));
          }
        },
        onDrop: (e) => {
          const task = dragging.current;
          if (!task) return;
          e.preventDefault();
          const before = canReorderBar(task) ? barBefore(e.currentTarget, e.clientY) : undefined;
          dragging.current = null;
          setDragged(null);
          setOverDay(null);
          setInsertAt(null);
          const moved = task.dueDate !== day;
          const order = before === undefined ? null : barOrder(byDay.get(day) ?? [], task, before);
          // A failed save is already reported by the mutation cache, so the rejection is ignored here.
          void (async () => {
            if (task.dueDate && moved) {
              await mutations.moveToDate.mutateAsync({
                id: task.id,
                from: task.dueDate,
                date: day,
              });
            }
            if (order) await mutations.reorder.mutateAsync(order);
          })().catch(() => undefined);
        },
      }),
    },
  };

  return (
    <div className="flex h-full min-h-0">
      <section
        className="flex min-w-0 flex-1 flex-col gap-4 overflow-hidden px-6 py-5"
        aria-labelledby="calendar-title"
      >
        <header className="flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            onClick={() => {
              go(today);
            }}
          >
            {t.today}
          </Button>
          <div className="flex items-center">
            <IconButton
              label={t.previous[mode]}
              onClick={() => {
                step(-1);
              }}
            >
              <ChevronLeft size={18} />
            </IconButton>
            <IconButton
              label={t.next[mode]}
              onClick={() => {
                step(1);
              }}
            >
              <ChevronRight size={18} />
            </IconButton>
          </div>
          <h1
            id="calendar-title"
            className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-text-primary"
          >
            {calendarTitle(mode, anchor, weekStart)}
          </h1>
          <SegmentedControl
            label={t.view}
            value={mode}
            options={MODES.map((m) => ({ value: m, label: t.modes[m] }))}
            onChange={(m) => {
              go(anchor, m);
            }}
          />
        </header>

        <div
          key={`${mode}|${range.from}`}
          className={cn("flex min-h-0 flex-1 flex-col", shown.slide)}
          onWheel={onWheel}
        >
          {isPending ? (
            <div className="flex flex-1 flex-col gap-3" aria-busy="true" aria-label={t.loading}>
              <Skeleton className="h-full" />
            </div>
          ) : mode === "month" ? (
            <MonthGrid
              t={t}
              anchor={anchor}
              weekStart={weekStart}
              byDay={byDay}
              ctx={ctx}
              onDay={(d) => {
                go(d, "day");
              }}
              onCreate={setCreating}
            />
          ) : mode === "week" ? (
            <WeekGrid
              t={t}
              anchor={anchor}
              weekStart={weekStart}
              byDay={byDay}
              ctx={ctx}
              onDay={(d) => {
                go(d, "day");
              }}
              onCreate={setCreating}
            />
          ) : (
            <DayAgenda
              t={t}
              date={anchor}
              tasks={byDay.get(anchor) ?? []}
              ctx={ctx}
              onCreate={setCreating}
            />
          )}
        </div>
      </section>

      <DetailAside openId={selectedTaskId} label={t.details}>
        {(id) => <TaskDetailPanel taskId={id} onClose={closeTask} />}
      </DetailAside>

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(o) => {
          if (!o) setPendingDelete(null);
        }}
        title={detailText.confirmTitle}
        description={detailText.confirmBody}
        confirmLabel={detailText.delete}
        onConfirm={() => {
          const task = pendingDelete;
          if (!task) return;
          mutations.remove.mutate(task.id, {
            onSuccess: () => {
              if (selectedTaskId === task.id) closeTask();
            },
          });
          setPendingDelete(null);
        }}
      />

      <Dialog
        open={creating !== null}
        onOpenChange={(o) => !o && setCreating(null)}
        title={t.newTask}
        description={creating ? t.due(relativeDayLabel(creating, today)) : undefined}
      >
        {creating ? (
          <TaskForm
            task={null}
            defaults={{ dueDate: creating }}
            onSaved={() => {
              setCreating(null);
            }}
            onCancel={() => {
              setCreating(null);
            }}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

// ---- month ------------------------------------------------------------------------------------

/** Height of one event line in the month grid, in px (h-[22px] plus the 2px gap). */
const ITEM_HEIGHT = 24;
/** Space a cell's header takes: weekday label (first row only) and the day number. */
const HEADER_FIRST_ROW = 50;
const HEADER = 32;

function MonthGrid({
  t,
  anchor,
  weekStart,
  byDay,
  ctx,
  onDay,
  onCreate,
}: {
  t: CalendarText;
  anchor: string;
  weekStart: 0 | 1;
  byDay: Map<string, Task[]>;
  ctx: ItemContext;
  onDay: (date: string) => void;
  onCreate: (date: string) => void;
}) {
  const weekdays = useMessages(common).weekdaysHeader;
  const first = firstOfMonth(anchor);
  const gridStart = startOfWeek(first, weekStart);
  const weeks = weeksInMonthGrid(first, weekStart);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  const month = first.slice(0, 7);

  // How many event lines fit in a cell; the rest collapse into "N more".
  const gridRef = useRef<HTMLDivElement>(null);
  const [rowHeight, setRowHeight] = useState(0);
  useEffect(() => {
    const el = gridRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      setRowHeight(el.clientHeight / weeks);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [weeks]);
  const capacity = (firstRow: boolean) =>
    rowHeight === 0
      ? 3
      : Math.max(1, Math.floor((rowHeight - (firstRow ? HEADER_FIRST_ROW : HEADER)) / ITEM_HEIGHT));

  return (
    <div
      ref={gridRef}
      role="grid"
      aria-label={t.month}
      className="glass grid min-h-0 flex-1 grid-cols-7 overflow-hidden rounded-(--radius-card)"
      style={{ gridTemplateRows: `repeat(${String(weeks)}, minmax(0, 1fr))` }}
    >
      {cells.map((day, index) => {
        const items = byDay.get(day) ?? [];
        const holiday = vietnamHoliday(day);
        const firstRow = index < 7;
        const birthday = isBirthday(day, ctx.birthDate);
        const inMonth = day.slice(0, 7) === month;
        const isToday = day === ctx.today;
        const slots = capacity(firstRow);
        const compactBirthday = birthday && slots === 1 && items.length > 0;
        const limit = birthday && !compactBirthday ? slots - 1 : slots;
        const shown = items.length > limit ? items.slice(0, Math.max(0, limit - 1)) : items;
        const hidden = items.length - shown.length;
        const isFirstOfMonth = day.endsWith("-01");
        return (
          <div
            key={day}
            role="gridcell"
            aria-label={t.dayLabel(
              formatDate(day, { day: "numeric", month: "long" }),
              items.length,
            )}
            onClick={(e) => {
              if (e.target === e.currentTarget) onCreate(day);
            }}
            {...ctx.drag.target(day)}
            className={cn(
              "flex min-h-0 min-w-0 cursor-default flex-col gap-0.5 overflow-hidden px-1 pt-1.5 pb-1 transition-[background-color,box-shadow] duration-150",
              index % 7 !== 6 && "border-r border-border",
              index < cells.length - 7 && "border-b border-border",
              !inMonth && "bg-(--cell-dim)",
              ctx.drag.overDay === day && DROP_HIGHLIGHT,
            )}
          >
            <div className="pointer-events-none flex flex-col items-center gap-0.5">
              {firstRow ? (
                <span className="text-[11px] font-medium tracking-wide text-text-secondary">
                  {weekdays[weekdayOf(day)]}
                </span>
              ) : null}
              <button
                type="button"
                aria-label={t.openDay(formatDate(day, { day: "numeric", month: "long" }))}
                onClick={() => {
                  onDay(day);
                }}
                className={cn(
                  "pointer-events-auto flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs transition-colors",
                  isToday
                    ? "bg-primary font-semibold text-on-primary"
                    : inMonth
                      ? "text-text-primary hover:bg-surface-hover"
                      : "text-text-muted hover:bg-surface-hover",
                )}
              >
                {isFirstOfMonth
                  ? formatDate(day, { day: "numeric", month: "short" })
                  : Number(day.slice(8, 10))}
                {compactBirthday && (
                  <span className="ml-1" title={t.birthday} aria-label={t.birthday} role="img">
                    <Cake size={15} aria-hidden="true" />
                  </span>
                )}
              </button>
            </div>
            {birthday && !compactBirthday && <BirthdayBadge label={t.birthday} />}
            {withDropGap(shown, ctx, day)}
            {holiday ? (
              <span
                className="truncate rounded-md bg-danger/12 px-2 py-1 text-[10px] font-medium text-danger"
                title={holiday.name[activeLanguage()]}
              >
                {holiday.name[activeLanguage()]}
              </span>
            ) : null}
            {hidden > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onDay(day);
                }}
                className="h-[22px] shrink-0 truncate rounded-md px-2 text-left text-xs font-medium text-text-secondary hover:bg-surface-hover"
              >
                {t.more(hidden)}
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

// ---- week -------------------------------------------------------------------------------------

function WeekGrid({
  t,
  anchor,
  weekStart,
  byDay,
  ctx,
  onDay,
  onCreate,
}: {
  t: CalendarText;
  anchor: string;
  weekStart: 0 | 1;
  byDay: Map<string, Task[]>;
  ctx: ItemContext;
  onDay: (date: string) => void;
  onCreate: (date: string) => void;
}) {
  const c = useMessages(common);
  const start = startOfWeek(anchor, weekStart);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div
      role="grid"
      aria-label={t.week}
      className="glass grid min-h-0 flex-1 grid-cols-7 overflow-hidden rounded-(--radius-card)"
    >
      {days.map((day, index) => {
        const items = byDay.get(day) ?? [];
        const holiday = vietnamHoliday(day);
        const isToday = day === ctx.today;
        return (
          <div
            key={day}
            role="gridcell"
            aria-label={t.dayLabel(
              formatDate(day, { day: "numeric", month: "long" }),
              items.length,
            )}
            {...ctx.drag.target(day)}
            className={cn(
              "group flex min-h-0 min-w-0 flex-col transition-[background-color,box-shadow] duration-150",
              index < 6 && "border-r border-border",
              ctx.drag.overDay === day && DROP_HIGHLIGHT,
            )}
          >
            <div className="flex flex-col items-center gap-1 border-b border-border py-3">
              <span
                className={cn(
                  "text-[11px] font-medium tracking-wide",
                  isToday ? "text-primary" : "text-text-secondary",
                )}
              >
                {c.weekdaysHeader[weekdayOf(day)]}
              </span>
              <button
                type="button"
                aria-label={t.openDay(formatDate(day, { day: "numeric", month: "long" }))}
                onClick={() => {
                  onDay(day);
                }}
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full text-xl transition-colors",
                  isToday
                    ? "bg-primary font-semibold text-on-primary"
                    : "text-text-primary hover:bg-surface-hover",
                )}
              >
                {Number(day.slice(8, 10))}
              </button>
              {isBirthday(day, ctx.birthDate) && <BirthdayBadge label={t.birthday} />}
              {holiday ? (
                <span
                  className="max-w-full truncate rounded-md bg-danger/12 px-2 py-1 text-[10px] font-medium text-danger"
                  title={holiday.name[activeLanguage()]}
                >
                  {holiday.name[activeLanguage()]}
                </span>
              ) : null}
            </div>
            <div
              className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1 py-2"
              onClick={(e) => {
                if (e.target === e.currentTarget) onCreate(day);
              }}
            >
              {items.map((task) => (
                <CalendarItem key={task.id} task={task} ctx={ctx} />
              ))}
              <button
                type="button"
                aria-label={t.newTaskOn(formatDate(day, { day: "numeric", month: "long" }))}
                onClick={() => {
                  onCreate(day);
                }}
                className="mt-1 flex h-[22px] items-center justify-center rounded-md text-text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:bg-surface-hover hover:text-text-primary focus-visible:opacity-100"
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---- day --------------------------------------------------------------------------------------

function DayAgenda({
  t,
  date,
  tasks,
  ctx,
  onCreate,
}: {
  t: CalendarText;
  date: string;
  tasks: Task[];
  ctx: ItemContext;
  onCreate: (date: string) => void;
}) {
  const c = useMessages(common);
  const holiday = vietnamHoliday(date);
  const timed = tasks.filter((task) => task.dueTime);
  const untimed = tasks.filter((task) => !task.dueTime);
  return (
    <div className="glass flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto rounded-(--radius-card) p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-text-secondary">
          {c.taskCount(tasks.length)} · {relativeDayLabel(date, ctx.today)}
        </p>
        {isBirthday(date, ctx.birthDate) && <BirthdayBadge label={t.birthday} />}
        {holiday ? (
          <span className="rounded-md bg-danger/12 px-2 py-1 text-xs font-medium text-danger">
            {holiday.name[activeLanguage()]}
          </span>
        ) : null}
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            onCreate(date);
          }}
        >
          <Plus size={14} aria-hidden="true" /> {t.newTaskThisDay}
        </Button>
      </div>
      {untimed.length > 0 ? (
        <section aria-label={t.anyTime} className="flex flex-col gap-1">
          <h2 className="text-[11px] font-semibold tracking-wide text-text-secondary uppercase">
            {t.anyTime}
          </h2>
          {untimed.map((task) => (
            <CalendarItem key={task.id} task={task} ctx={ctx} large />
          ))}
        </section>
      ) : null}
      {timed.length > 0 ? (
        <section aria-label={t.scheduled} className="flex flex-col gap-1">
          <h2 className="text-[11px] font-semibold tracking-wide text-text-secondary uppercase">
            {t.scheduled}
          </h2>
          {timed.map((task) => (
            <CalendarItem key={task.id} task={task} ctx={ctx} large />
          ))}
        </section>
      ) : null}
      {tasks.length === 0 ? <p className="text-sm text-text-secondary">{t.nothingDue}</p> : null}
    </div>
  );
}

// ---- items ------------------------------------------------------------------------------------

/** Dark text for the pastel project colors, which are light in both themes. */
const ON_PASTEL = "#16151f";

/**
 * One task on the calendar, drawn the way Google Calendar draws events: a task without a time is
 * a filled bar in its project color; a timed task is a colored dot, its time and its title.
 */
function CalendarItem({
  task,
  ctx,
  large = false,
}: {
  task: Task;
  ctx: ItemContext;
  large?: boolean;
}) {
  const t = useMessages(messages);
  const color = task.projectId ? ctx.projects.get(task.projectId)?.color : undefined;
  const overdue = isOverdue(task, ctx.now, ctx.today);
  const done = task.status === "completed";
  const selected = ctx.selected === task.id;
  const iconSize = large ? 15 : 12;
  // Each item is a size container: in a narrow month or week cell the category icon and then
  // the time give way, so the title always keeps some room (Google Calendar does the same).
  const shared = cn(
    "@container flex w-full min-w-0 shrink-0 items-center rounded-md text-left transition-[background-color,filter,box-shadow] duration-150",
    large ? "h-9 gap-1.5 px-2 text-sm" : "h-[22px] gap-1 px-1.5 text-xs",
    selected && "ring-2 ring-primary ring-offset-1 ring-offset-surface",
    done && "opacity-60",
    ctx.drag.occurrence?.id === task.id &&
      ctx.drag.occurrence.dueDate === task.dueDate &&
      "opacity-40",
    task.historical ? "cursor-pointer" : "cursor-grab active:cursor-grabbing",
  );
  const category =
    task.category !== "other" ? (
      <span className={large ? "inline-flex" : "hidden @[5.5rem]:inline-flex"}>
        <CategoryIcon category={task.category} size={iconSize} tinted={Boolean(task.dueTime)} />
      </span>
    ) : null;

  if (!task.dueTime) {
    return (
      <CalendarTaskMenu task={task} actions={ctx.actions}>
        <button
          type="button"
          draggable={!task.historical}
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData(DRAG_TYPE, task.id);
            ctx.drag.start(task);
          }}
          onDragEnd={ctx.drag.end}
          onClick={() => {
            ctx.onTask(task.id);
          }}
          title={task.title}
          data-day-bar={task.id}
          aria-current={selected ? "true" : undefined}
          className={cn(
            shared,
            "font-medium hover:brightness-110",
            !color && "bg-primary text-on-primary",
          )}
          style={color ? { background: color, color: ON_PASTEL } : undefined}
        >
          <CalendarDays
            size={iconSize}
            aria-hidden="true"
            className={cn("shrink-0 opacity-80", !large && "hidden @[4rem]:block")}
          />
          {category}
          <span className={cn("truncate", done && "line-through")}>{task.title}</span>
          {overdue ? <span className="sr-only">{t.overdue}</span> : null}
        </button>
      </CalendarTaskMenu>
    );
  }

  // Narrow month and week cells show the start time only, like Google Calendar; the day agenda
  // and the tooltip show the whole range.
  const fullTime = timeRange(task.dueTime, task.endTime);
  return (
    <CalendarTaskMenu task={task} actions={ctx.actions}>
      <button
        type="button"
        draggable={!task.historical}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData(DRAG_TYPE, task.id);
          ctx.drag.start(task);
        }}
        onDragEnd={ctx.drag.end}
        onClick={() => {
          ctx.onTask(task.id);
        }}
        title={`${fullTime} ${task.title}`}
        aria-current={selected ? "true" : undefined}
        className={cn(shared, "text-text-primary hover:bg-surface-hover")}
      >
        <Clock
          size={iconSize}
          aria-hidden="true"
          className={cn("shrink-0", overdue ? "text-danger" : !color && "text-primary")}
          style={!overdue && color ? { color } : undefined}
        />
        <span
          className={cn(
            "shrink-0 tabular-nums text-text-secondary",
            !large && "hidden @[6.5rem]:inline",
          )}
        >
          {large ? fullTime : task.dueTime}
        </span>
        {category}
        <span className={cn("truncate", done && "line-through")}>{task.title}</span>
        {overdue ? <span className="sr-only">{t.overdue}</span> : null}
      </button>
    </CalendarTaskMenu>
  );
}

// ---- helpers ----------------------------------------------------------------------------------

/** All-day tasks first (as bars, like Google Calendar), then by time. Bars keep their dragged order. */
function compareCalendarItems(a: Task, b: Task): number {
  if (completedLast(a, b)) return completedLast(a, b);
  if (!a.dueTime && b.dueTime) return -1;
  if (a.dueTime && !b.dueTime) return 1;
  if (!a.dueTime && !b.dueTime) return a.sortOrder - b.sortOrder;
  return compareDue(a, b);
}

/** Only one-off all-day bars can be reordered inside a day; timed items keep their time order. */
function canReorderBar(task: Task): boolean {
  return !task.dueTime && !task.historical && !task.repeatInstance;
}

/** The id of the first all-day bar that starts below the pointer, or null for after the last. */
function barBefore(cell: Element, y: number): string | null {
  for (const bar of cell.querySelectorAll<HTMLElement>("[data-day-bar]")) {
    const rect = bar.getBoundingClientRect();
    if (y < rect.top + rect.height / 2) return bar.getAttribute("data-day-bar");
  }
  return null;
}

/**
 * The day's bar order with the dragged task placed before `before`. Null when nothing changes.
 * The dragged task may come from another day, so it is not expected in `dayTasks`.
 */
function barOrder(dayTasks: readonly Task[], task: Task, before: string | null): string[] | null {
  if (before === task.id) return null;
  const current = [...new Set(dayTasks.filter(canReorderBar).map((t) => t.id))];
  const without = current.filter((id) => id !== task.id);
  const at = before !== null && without.includes(before) ? without.indexOf(before) : without.length;
  const next = [...without.slice(0, at), task.id, ...without.slice(at)];
  const unchanged = next.length === current.length && next.every((id, i) => id === current[i]);
  return unchanged ? null : next;
}

/** Empty space shown where a dragged bar will land. */
function DropGap() {
  return (
    <div
      aria-hidden="true"
      className="h-[22px] shrink-0 rounded-md border border-dashed border-primary/60 bg-primary/10"
    />
  );
}

/** A day's items with the drop gap placed in the list, when a bar is being dragged over it. */
function withDropGap(items: readonly Task[], ctx: ItemContext, day: string): ReactNode[] {
  const gap = ctx.drag.insert?.day === day ? ctx.drag.insert.before : undefined;
  if (gap === undefined) {
    return items.map((task) => <CalendarItem key={task.id} task={task} ctx={ctx} />);
  }
  let placed = false;
  const rows: ReactNode[] = [];
  for (const task of items) {
    const here = gap === null ? !task.dueTime : task.id === gap;
    if (!placed && here) {
      rows.push(<DropGap key="drop-gap" />);
      placed = true;
    }
    rows.push(<CalendarItem key={task.id} task={task} ctx={ctx} />);
  }
  if (!placed) rows.push(<DropGap key="drop-gap" />);
  return rows;
}

function firstOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** 4 to 6 rows: only the weeks that contain days of the month. */
function weeksInMonthGrid(first: string, weekStart: 0 | 1): number {
  const [y, m] = first.split("-").map(Number) as [number, number];
  const daysInMonth = new Date(y, m, 0).getDate();
  const lead = (weekdayOf(first) - weekStart + 7) % 7;
  return Math.ceil((lead + daysInMonth) / 7);
}

function visibleRange(
  mode: CalendarMode,
  anchor: string,
  weekStart: 0 | 1,
): { from: string; to: string } {
  if (mode === "day") return { from: anchor, to: anchor };
  if (mode === "week") {
    const s = startOfWeek(anchor, weekStart);
    return { from: s, to: addDays(s, 6) };
  }
  const first = firstOfMonth(anchor);
  const gridStart = startOfWeek(first, weekStart);
  return { from: gridStart, to: addDays(gridStart, weeksInMonthGrid(first, weekStart) * 7 - 1) };
}

/** First day of the week containing `date`, given the configured week start (0 = Sun, 1 = Mon). */
function startOfWeek(date: string, weekStart: 0 | 1): string {
  const offset = (weekdayOf(date) - weekStart + 7) % 7;
  return addDays(date, -offset);
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

function calendarTitle(mode: CalendarMode, anchor: string, weekStart: 0 | 1): string {
  if (mode === "day") {
    return capitalize(
      formatDate(anchor, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    );
  }
  if (mode === "week") {
    const s = startOfWeek(anchor, weekStart);
    const e = addDays(s, 6);
    return `${formatDate(s, { day: "numeric", month: "short" })} – ${formatDate(e, {
      day: "numeric",
      month: "short",
      year: "numeric",
    })}`;
  }
  return capitalize(formatDate(anchor, { month: "long", year: "numeric" }));
}
