import { diffInCalendarDays, isTimeOnly } from "./calendar-date";
import { OPEN_STATUSES, PRIORITY_RANK, type FocusSession, type Task } from "./types";

export const ENERGY_LEVELS = ["low", "medium", "high"] as const;
export type EnergyLevel = (typeof ENERGY_LEVELS)[number];
export interface PlanningState {
  day: string;
  energy: EnergyLevel;
  taskEnergy: Record<string, EnergyLevel>;
}

export function parsePlanningState(raw: string | null, day: string): PlanningState {
  let value: unknown;
  try {
    value = raw ? JSON.parse(raw) : null;
  } catch {
    value = null;
  }
  const obj = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const levels: Record<string, EnergyLevel> = {};
  if (obj["taskEnergy"] && typeof obj["taskEnergy"] === "object") {
    for (const [id, level] of Object.entries(obj["taskEnergy"])) {
      if (ENERGY_LEVELS.includes(level as EnergyLevel) && id !== "__proto__")
        levels[id] = level as EnergyLevel;
    }
  }
  return {
    day,
    energy:
      obj["day"] === day && ENERGY_LEVELS.includes(obj["energy"] as EnergyLevel)
        ? (obj["energy"] as EnergyLevel)
        : "medium",
    taskEnergy: levels,
  };
}

export function isPlanningOpen(task: Task): boolean {
  return (OPEN_STATUSES as readonly string[]).includes(task.status);
}

/** Scheduled duration where available, otherwise a transparent 30-minute estimate. */
export function workloadMinutes(task: Task): number {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  if (task.dueTime && task.endTime && isTimeOnly(task.dueTime) && isTimeOnly(task.endTime)) {
    const duration = minutes(task.endTime) - minutes(task.dueTime);
    if (duration > 0) return duration;
  }
  return 30;
}

export function workloadLevel(minutes: number): "none" | "low" | "medium" | "high" {
  return minutes <= 0 ? "none" : minutes <= 120 ? "low" : minutes <= 240 ? "medium" : "high";
}

export function dailyLoads(tasks: Task[]): Map<string, number> {
  const result = new Map<string, number>();
  for (const task of tasks) {
    if (!isPlanningOpen(task) || !task.dueDate) continue;
    result.set(task.dueDate, (result.get(task.dueDate) ?? 0) + workloadMinutes(task));
  }
  return result;
}

export function suggestTasks(tasks: Task[], state: PlanningState, today: string) {
  const loads = dailyLoads(tasks);
  const energyRank = { low: 0, medium: 1, high: 2 };
  return tasks
    .filter(isPlanningOpen)
    .map((task) => {
      const required = state.taskEnergy[task.id] ?? "medium";
      const days = task.dueDate ? diffInCalendarDays(today, task.dueDate) : null;
      const urgency =
        days === null
          ? 0
          : days < 0
            ? 100 + Math.min(-days, 30)
            : days === 0
              ? 80
              : days <= 3
                ? 50 - days * 5
                : days <= 7
                  ? 20
                  : 0;
      const mismatch = Math.max(0, energyRank[required] - energyRank[state.energy]);
      const load = task.dueDate ? (loads.get(task.dueDate) ?? 0) : 0;
      const score =
        urgency + PRIORITY_RANK[task.priority] * 8 - mismatch * 12 - (load > 240 ? 4 : 0);
      return { task, required, days, mismatch, score };
    })
    .sort((a, b) => b.score - a.score || a.task.title.localeCompare(b.task.title));
}

export function focusHours(sessions: FocusSession[]) {
  const buckets = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    count: 0,
    attempts: 0,
    minutes: 0,
  }));
  for (const session of sessions) {
    if (session.kind !== "focus") continue;
    const hour = new Date(session.startedAt).getHours();
    const bucket = buckets[hour];
    if (!bucket) continue;
    bucket.attempts++;
    if (session.outcome !== "completed") continue;
    bucket.count++;
    bucket.minutes += session.elapsedMs / 60000;
  }
  return buckets;
}
