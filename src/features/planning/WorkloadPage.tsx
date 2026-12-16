import { Link, useSearchParams } from "react-router";
import { Button, IconButton } from "@/components/ui/primitives";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, daysInMonth, isDateOnly, weekdayOf } from "@/domain/calendar-date";
import { dailyLoads, workloadLevel } from "@/domain/planning";
import { localToday, useTasks } from "@/hooks/data";
import { useSettings } from "@/hooks/use-settings";
import { formatDate } from "@/lib/format";
import { useMessages } from "@/i18n/react";
import { planningMessages } from "./messages";
import { common } from "@/i18n/common";
import { cn } from "@/lib/cn";

function moveMonth(day: string, delta: number): string {
  const [year, month] = day.split("-").map(Number) as [number, number, number];
  const date = new Date(year, month - 1 + delta, 1);
  return String(date.getFullYear()) + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-01";
}

const colors = {
  none: "bg-transparent",
  low: "bg-[color-mix(in_srgb,var(--primary)_12%,transparent)]",
  medium: "bg-[color-mix(in_srgb,var(--warning)_18%,transparent)]",
  high: "bg-[color-mix(in_srgb,var(--danger)_22%,transparent)]",
};

export function WorkloadPage() {
  const t = useMessages(planningMessages);
  const weekdays = useMessages(common).weekdaysHeader;
  const today = localToday();
  const [params, setParams] = useSearchParams();
  const raw = params.get("date") ?? today;
  const anchor = isDateOnly(raw) ? raw : today;
  const first = anchor.slice(0, 7) + "-01";
  const [year, month] = first.split("-").map(Number) as [number, number, number];
  const { data: settings } = useSettings();
  const offset = (weekdayOf(first) - (settings?.weekStart ?? 1) + 7) % 7;
  const start = addDays(first, -offset);
  const count = Math.ceil((offset + daysInMonth(year, month - 1)) / 7) * 7;
  const tasks = useTasks({ dueFrom: start, dueTo: addDays(start, count - 1) });
  const loads = dailyLoads(tasks.data ?? []);
  const go = (date: string) => setParams({ date });
  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-hidden px-6 py-5">
      <header className="flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={() => go(today)}>
          {t.today}
        </Button>
        <div className="flex items-center">
          <IconButton label={t.previous} onClick={() => go(moveMonth(first, -1))}>
            <ChevronLeft size={18} />
          </IconButton>
          <IconButton label={t.next} onClick={() => go(moveMonth(first, 1))}>
            <ChevronRight size={18} />
          </IconButton>
        </div>
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight text-text-primary">
          {formatDate(first, { month: "long", year: "numeric" })}
        </h1>
      </header>
      <p className="text-sm text-text-muted">{t.loadHint}</p>
      <div className="flex flex-wrap gap-3 text-xs text-text-secondary">
        {(["none", "low", "medium", "high"] as const).map((level) => (
          <span key={level} className={colors[level] + " rounded px-2 py-1"}>
            {t[level]}
          </span>
        ))}
      </div>
      {tasks.isError && <p role="alert">{t.saveError}</p>}
      <div
        role="grid"
        aria-label={t.workload}
        className="glass grid min-h-0 flex-1 grid-cols-7 overflow-hidden rounded-(--radius-card)"
        style={{ gridTemplateRows: "repeat(" + String(count / 7) + ", minmax(0, 1fr))" }}
      >
        {Array.from({ length: count }, (_, i) => {
          const day = addDays(start, i);
          const minutes = loads.get(day) ?? 0;
          const level = workloadLevel(minutes);
          return (
            <div
              key={day}
              role="gridcell"
              className={cn(
                "flex min-h-0 min-w-0 flex-col items-center gap-1 overflow-hidden px-1 pt-1.5 pb-1",
                i % 7 !== 6 && "border-r border-border",
                i < count - 7 && "border-b border-border",
                day.slice(0, 7) !== first.slice(0, 7) && "bg-(--cell-dim)",
              )}
            >
              {i < 7 && (
                <span className="text-[11px] font-medium tracking-wide text-text-secondary">
                  {weekdays[weekdayOf(day)]}
                </span>
              )}
              <Link
                to={"/calendar?view=day&date=" + day}
                aria-label={day + " · " + t.minutes(minutes) + " · " + t[level]}
                className={cn(
                  "flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs transition-colors",
                  day === today
                    ? "bg-primary font-semibold text-on-primary"
                    : day.slice(0, 7) === first.slice(0, 7)
                      ? "text-text-primary hover:bg-surface-hover"
                      : "text-text-muted hover:bg-surface-hover",
                )}
              >
                {day.endsWith("-01")
                  ? formatDate(day, { day: "numeric", month: "short" })
                  : Number(day.slice(-2))}
              </Link>
              {minutes > 0 && (
                <Link
                  to={"/calendar?view=day&date=" + day}
                  className={cn(
                    "w-full truncate rounded-md px-2 py-1 text-center text-xs font-medium text-text-primary hover:bg-surface-hover",
                    colors[level],
                  )}
                >
                  {t.minutes(minutes)}
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
