import { memo, useState } from "react";
import { CalendarDays, ChevronDown, Clock, Repeat, Bell, Flag, Folder } from "lucide-react";
import { useSubtaskMutations, useSubtasks } from "@/hooks/data";
import { Checkbox, Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { dueLabel } from "@/lib/format";
import { isOverdue } from "@/domain/task-rules";
import type { Project, Task } from "@/domain/types";
import { PRIORITY_COLORS } from "./priority";
import { StatusBadge } from "./StatusBadge";
import { CategoryIcon } from "./categories";
import { common } from "@/i18n/common";
import { useMessages } from "@/i18n/react";
import { taskMessages } from "./messages";
import { CompletionCheckbox } from "./CompletionCheckbox";

export const TaskRow = memo(function TaskRow({
  task,
  project,
  today,
  now,
  selected,
  checkedForBulk = false,
  bulkMode = false,
  onOpen,
  onToggleComplete,
  onToggleBulk,
  showDue = true,
}: {
  task: Task;
  project: Project | undefined;
  today: string;
  now: Date;
  selected: boolean;
  checkedForBulk?: boolean;
  /** Some rows are selected: show every selection box, not only on hover. */
  bulkMode?: boolean;
  onOpen: (id: string) => void;
  onToggleComplete: (task: Task) => void;
  /** Lists that support selecting several tasks; without it the row has no selection box. */
  onToggleBulk?: (id: string, checked: boolean) => void;
  showDue?: boolean;
}) {
  const completed = task.status === "completed";
  const overdue = showDue && isOverdue(task, now, today);
  const due = dueLabel(task.dueDate, task.dueTime, today, task.endTime);
  const priorityColor = PRIORITY_COLORS[task.priority];
  const t = useMessages(taskMessages).row;
  const c = useMessages(common);
  const [expanded, setExpanded] = useState(false);
  const hasSubtasks = task.subtaskTotal > 0;

  return (
    <div
      role="row"
      aria-selected={selected}
      className={cn(
        "group flex flex-col rounded-xl border px-3 row-pad transition-[background-color,border-color] duration-200",
        selected
          ? "glass-chip-active"
          : "border-transparent hover:border-(--glass-edge) hover:bg-surface hover:shadow-[inset_0_1px_0_var(--glass-highlight-soft)]",
      )}
    >
      <div className="flex items-center gap-3">
        {/* The square box selects the row for bulk actions. It stays out of sight until the row is
          hovered or a selection exists, so it is not mistaken for the "done" circle next to it. */}
        {task.historical ? (
          <span className="w-[18px]" />
        ) : onToggleBulk ? (
          <span
            className={cn(
              "flex transition-opacity duration-150",
              bulkMode || checkedForBulk
                ? "opacity-100"
                : "opacity-0 group-hover:opacity-100 focus-within:opacity-100",
            )}
          >
            <Checkbox
              label={t.select(task.title)}
              checked={checkedForBulk}
              onCheckedChange={(checked) => {
                onToggleBulk(task.id, checked);
              }}
            />
          </span>
        ) : null}
        <CompletionCheckbox
          round
          title={task.title}
          due={due}
          disabled={task.historical && !task.reopenable}
          checked={completed}
          onChange={() => {
            onToggleComplete(task);
          }}
        />
        <button
          type="button"
          onClick={() => {
            onOpen(task.id);
          }}
          className="flex min-w-0 flex-1 flex-col items-start gap-1 rounded-md text-left focus-visible:outline-offset-0"
        >
          <span className="flex w-full min-w-0 items-center gap-2">
            <CategoryIcon category={task.category} size={15} />
            {priorityColor ? (
              <Flag
                size={12}
                className="shrink-0"
                style={{ color: priorityColor }}
                fill="currentColor"
                aria-label={t.priority(c.priority[task.priority])}
              />
            ) : null}
            <span
              className={cn(
                "truncate text-sm font-medium text-text-primary",
                completed && "text-text-muted line-through",
              )}
            >
              {task.title}
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
            {showDue && due ? (
              <span className={cn("inline-flex items-center gap-1", overdue && "text-danger")}>
                {task.dueTime ? (
                  <Clock size={12} aria-hidden="true" />
                ) : (
                  <CalendarDays size={12} aria-hidden="true" />
                )}
                {overdue ? t.overdue(due) : due}
              </span>
            ) : null}
            {task.recurrence ? (
              <span className="inline-flex items-center gap-1" title={t.recurring}>
                <Repeat size={12} aria-hidden="true" />
                <span className="sr-only">{t.recurring}</span>
              </span>
            ) : null}
            {task.reminder && !task.reminder.firedAt ? (
              <span className="inline-flex items-center gap-1" title={t.reminderSet}>
                <Bell size={12} aria-hidden="true" />
                <span className="sr-only">{t.reminderSet}</span>
              </span>
            ) : null}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-2">
          {hasSubtasks ? (
            <button
              type="button"
              aria-expanded={expanded}
              aria-label={expanded ? t.hideSubtasks(task.title) : t.showSubtasks(task.title)}
              onClick={() => {
                setExpanded((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
            >
              {t.subtasks(task.subtaskCompleted, task.subtaskTotal)}
              <ChevronDown
                size={13}
                aria-hidden="true"
                className={cn("transition-transform duration-200", expanded && "rotate-180")}
              />
            </button>
          ) : null}
          <StatusBadge status={task.status} size="sm" />
          {project ? (
            <Badge color={project.color} className="hidden xl:inline-flex">
              <Folder size={11} aria-hidden="true" className="sr-only" />
              {project.name}
            </Badge>
          ) : null}
        </div>
      </div>
      {expanded && hasSubtasks ? (
        <SubtaskList taskId={task.id} readOnly={Boolean(task.historical)} />
      ) : null}
    </div>
  );
});

/** The subtasks of one row, shown under it when the row is expanded. */
function SubtaskList({ taskId, readOnly }: { taskId: string; readOnly: boolean }) {
  const { data: subtasks = [] } = useSubtasks(taskId);
  const mutations = useSubtaskMutations(taskId);
  return (
    <ul className="animate-enter mt-1.5 mb-0.5 ml-[30px] flex flex-col gap-0.5 border-l border-border pl-3">
      {subtasks.map((sub) => (
        <li key={sub.id} className="flex items-center gap-2 py-0.5">
          <CompletionCheckbox
            title={sub.title}
            checked={sub.completed}
            disabled={readOnly}
            onChange={(completed) => {
              mutations.toggle.mutate({ id: sub.id, completed });
            }}
          />
          <span
            className={cn(
              "truncate text-[13px]",
              sub.completed ? "text-text-muted line-through" : "text-text-secondary",
            )}
          >
            {sub.title}
          </span>
        </li>
      ))}
    </ul>
  );
}
