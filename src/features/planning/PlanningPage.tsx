import { Link } from "react-router";
import { Card, Select } from "@/components/ui/primitives";
import { useTasks, localToday } from "@/hooks/data";
import { ENERGY_LEVELS, suggestTasks, type EnergyLevel } from "@/domain/planning";
import { useMessages } from "@/i18n/react";
import { PriorityBadge } from "@/features/tasks/priority";
import { formatDate } from "@/lib/format";
import { planningMessages } from "./messages";
import { usePlanning } from "./use-planning";

export function PlanningPage() {
  const t = useMessages(planningMessages);
  const tasks = useTasks({});
  const planning = usePlanning();
  const state = planning.data;
  if (tasks.isPending || planning.isPending) return <div role="status">…</div>;
  if (tasks.isError || planning.isError || !state) return <p role="alert">{t.saveError}</p>;
  const suggestions = suggestTasks(tasks.data, state, localToday());
  const options = ENERGY_LEVELS.map((level) => (
    <option key={level} value={level}>
      {t[level]}
    </option>
  ));
  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto px-8 py-7">
      <h1 className="text-xl font-semibold text-text-primary">{t.planning}</h1>
      <Card className="flex flex-col gap-3">
        <label className="flex items-center gap-3 text-text-primary">
          {t.energy}
          <Select
            className="w-32"
            value={state.energy}
            onChange={(e) => planning.update.mutate({ energy: e.target.value as EnergyLevel })}
          >
            {options}
          </Select>
        </label>
        <p className="text-sm text-text-muted">{t.hint}</p>
        {planning.update.isError && <p role="alert">{t.saveError}</p>}
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold text-text-primary">{t.suggestions}</h2>
        {suggestions.length === 0 && <p>{t.noTasks}</p>}
        {suggestions.map(({ task, required }) => (
          <div
            key={task.id}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 py-2"
          >
            <div className="flex flex-col gap-1">
              <Link
                className="text-text-primary hover:underline"
                to={"/my-tasks/all?task=" + encodeURIComponent(task.id)}
              >
                {task.title}
              </Link>
              <div className="flex items-center gap-2 text-xs text-text-muted">
                <PriorityBadge priority={task.priority} />
                {task.dueDate && (
                  <span>
                    {formatDate(task.dueDate, { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                )}
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-text-muted">
              {t.required}
              <Select
                className="w-28"
                value={required}
                onChange={(e) =>
                  planning.update.mutate({ taskId: task.id, energy: e.target.value as EnergyLevel })
                }
              >
                {options}
              </Select>
            </label>
          </div>
        ))}
      </Card>
    </div>
  );
}
