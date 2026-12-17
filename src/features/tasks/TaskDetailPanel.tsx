import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, Plus, Sun, Trash2, X } from "lucide-react";
import { Button, ConfirmDialog, IconButton, Input } from "@/components/ui/primitives";
import { CompletionCheckbox } from "./CompletionCheckbox";
import {
  useMyDayEntries,
  useSubtaskMutations,
  useSubtasks,
  useTask,
  useTaskMutations,
  localToday,
} from "@/hooks/data";
import { TaskForm } from "./TaskForm";
import { TaskDetailsSection } from "./TaskDetailsSection";
import { AttachmentsSection } from "./AttachmentsSection";
import type { Subtask } from "@/domain/types";
import { common } from "@/i18n/common";
import { useMessages } from "@/i18n/react";
import { formatInstant } from "@/lib/format";
import { taskMessages } from "./messages";

export function TaskDetailPanel({
  taskId,
  onClose,
  onDeleted,
  onDuplicated,
}: {
  taskId: string;
  onClose: () => void;
  onDeleted?: () => void;
  onDuplicated?: (id: string) => void;
}) {
  const { data: task, isPending } = useTask(taskId);
  const { data: subtasks = [] } = useSubtasks(taskId);
  // Sub-task order and completion are persisted through the subtask mutations below.
  const today = localToday();
  const { data: myDay = [] } = useMyDayEntries(today);
  const mutations = useTaskMutations();
  const subMutations = useSubtaskMutations(taskId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newSubtask, setNewSubtask] = useState("");
  const t = useMessages(taskMessages).detail;
  const c = useMessages(common);

  if (isPending) {
    return <div className="p-6 text-sm text-text-secondary">{t.loading}</div>;
  }
  if (!task) {
    return (
      <div className="p-6 text-sm text-text-secondary">
        {t.missing}
        <div className="mt-3">
          <Button onClick={onClose}>{c.actions.close}</Button>
        </div>
      </div>
    );
  }

  if (task.historical) {
    return (
      <HistoryDetail
        title={task.title}
        description={task.description}
        completedAt={task.completedAt}
        subtasks={subtasks}
        onClose={onClose}
      />
    );
  }

  const inMyDay = myDay.some((e) => e.taskId === task.id);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* The actions wrap onto a second line when the labels are long (Vietnamese), so the close
          button always stays inside the panel. */}
      <div className="flex items-start gap-2 border-b border-border px-4 py-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
          <Button
            size="sm"
            variant={inMyDay ? "primary" : "secondary"}
            aria-pressed={inMyDay}
            onClick={() => {
              if (inMyDay) mutations.removeFromMyDay.mutate({ id: task.id, day: today });
              else mutations.addToMyDay.mutate({ id: task.id, day: today });
            }}
          >
            <Sun size={14} aria-hidden="true" />
            {inMyDay ? t.inMyDay : t.addToMyDay}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              mutations.setStatus.mutate({
                id: task.id,
                status: task.status === "completed" ? "todo" : "completed",
              });
            }}
          >
            {task.status === "completed" ? t.reopen : t.complete}
          </Button>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <IconButton
            label={t.duplicate}
            onClick={async () => {
              const copy = await mutations.duplicate.mutateAsync(task.id);
              onDuplicated?.(copy.id);
            }}
          >
            <Copy size={15} />
          </IconButton>
          <IconButton
            label={t.delete}
            onClick={() => {
              setConfirmDelete(true);
            }}
          >
            <Trash2 size={15} />
          </IconButton>
          <IconButton label={t.closeDetails} onClick={onClose}>
            <X size={16} />
          </IconButton>
        </div>
      </div>

      <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <TaskForm
          key={task.id}
          task={task}
          formId={`task-form-${task.id}`}
          autoFocusTitle={false}
          onSaved={() => undefined}
        />

        <TaskDetailsSection taskId={task.id} />

        <section aria-labelledby="subtasks-heading" className="mt-8 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 id="subtasks-heading" className="text-sm font-semibold text-text-primary">
              {t.subtasks}
            </h3>
            {subtasks.length > 0 ? (
              <span className="text-xs text-text-muted">
                {t.subtasksDone(subtasks.filter((s) => s.completed).length, subtasks.length)}
              </span>
            ) : null}
          </div>
          <ul className="flex flex-col gap-1" aria-label={t.subtasks}>
            {subtasks.map((sub, index) => (
              <SubtaskRow
                key={sub.id}
                subtask={sub}
                isFirst={index === 0}
                isLast={index === subtasks.length - 1}
                onToggle={(completed) => {
                  subMutations.toggle.mutate({ id: sub.id, completed });
                }}
                onRename={(title) => {
                  subMutations.rename.mutate({ id: sub.id, title });
                }}
                onDelete={() => {
                  subMutations.remove.mutate(sub.id);
                }}
                onMove={(dir) => {
                  const ids = subtasks.map((s) => s.id);
                  const i = ids.indexOf(sub.id);
                  const j = dir === "up" ? i - 1 : i + 1;
                  if (j < 0 || j >= ids.length) return;
                  [ids[i], ids[j]] = [ids[j] as string, ids[i] as string];
                  subMutations.reorder.mutate(ids);
                }}
              />
            ))}
          </ul>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const title = newSubtask.trim();
              if (!title) return;
              subMutations.add.mutate(title, {
                onSuccess: () => {
                  setNewSubtask("");
                },
              });
            }}
          >
            <Input
              value={newSubtask}
              onChange={(e) => {
                setNewSubtask(e.target.value);
              }}
              placeholder={t.addSubtaskPlaceholder}
              aria-label={t.newSubtaskTitle}
              maxLength={200}
            />
            <Button type="submit" size="md" aria-label={t.addSubtask}>
              <Plus size={15} />
            </Button>
          </form>
        </section>

        <AttachmentsSection taskId={task.id} />

        <p className="mt-6 text-xs text-text-muted">
          {t.meta(
            formatInstant(task.createdAt),
            formatInstant(task.updatedAt),
            task.occurrenceCount,
          )}
        </p>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t.confirmTitle}
        description={t.confirmBody}
        confirmLabel={t.delete}
        onConfirm={() => {
          mutations.remove.mutate(task.id, {
            onSuccess: () => {
              onDeleted?.();
              onClose();
            },
          });
        }}
      />
    </div>
  );
}

function SubtaskRow({
  subtask,
  isFirst,
  isLast,
  onToggle,
  onRename,
  onDelete,
  onMove,
}: {
  subtask: Subtask;
  isFirst: boolean;
  isLast: boolean;
  onToggle: (completed: boolean) => void;
  onRename: (title: string) => void;
  onDelete: () => void;
  onMove: (dir: "up" | "down") => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const t = useMessages(taskMessages).detail;
  return (
    <li className="group flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-surface-elevated">
      <CompletionCheckbox title={subtask.title} checked={subtask.completed} onChange={onToggle} />
      {draft === null ? (
        <button
          type="button"
          className={`min-w-0 flex-1 truncate text-left text-sm ${subtask.completed ? "text-text-muted line-through" : "text-text-primary"}`}
          onClick={() => {
            setDraft(subtask.title);
          }}
          aria-label={t.renameSubtask(subtask.title)}
        >
          {subtask.title}
        </button>
      ) : (
        <input
          autoFocus
          className="min-w-0 flex-1 rounded-md border border-primary bg-surface px-2 py-1 text-sm text-text-primary focus:outline-none"
          value={draft}
          aria-label={t.subtaskTitle}
          onChange={(e) => {
            setDraft(e.target.value);
          }}
          onBlur={() => {
            const next = (draft ?? "").trim();
            if (next && next !== subtask.title) onRename(next);
            setDraft(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            if (e.key === "Escape") setDraft(null);
          }}
        />
      )}
      <div className="flex opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <IconButton
          label={t.moveUp}
          disabled={isFirst}
          onClick={() => {
            onMove("up");
          }}
          className="h-6 w-6"
        >
          <ArrowUp size={13} />
        </IconButton>
        <IconButton
          label={t.moveDown}
          disabled={isLast}
          onClick={() => {
            onMove("down");
          }}
          className="h-6 w-6"
        >
          <ArrowDown size={13} />
        </IconButton>
        <IconButton label={t.deleteSubtask} onClick={onDelete} className="h-6 w-6">
          <X size={13} />
        </IconButton>
      </div>
    </li>
  );
}

/** A finished occurrence of a recurring task: what it was and how its subtasks stood. */
function HistoryDetail({
  title,
  description,
  completedAt,
  subtasks,
  onClose,
}: {
  title: string;
  description: string | null;
  completedAt: string | null;
  subtasks: Subtask[];
  onClose: () => void;
}) {
  const t = useMessages(taskMessages).detail;
  const done = subtasks.filter((s) => s.completed).length;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-start gap-2 border-b border-border px-4 py-3">
        <p className="min-w-0 flex-1 text-xs text-text-secondary">
          {t.historyNote(completedAt ? formatInstant(completedAt) : "")}
        </p>
        <IconButton label={t.closeDetails} onClick={onClose}>
          <X size={16} />
        </IconButton>
      </div>
      <div className="scrollbar-none min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <h2 className="text-lg font-semibold text-text-muted line-through">{title}</h2>
        {description ? (
          <p className="mt-2 text-sm whitespace-pre-wrap text-text-secondary">{description}</p>
        ) : null}
        <section aria-labelledby="history-subtasks" className="mt-8 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 id="history-subtasks" className="text-sm font-semibold text-text-primary">
              {t.subtasks}
            </h3>
            {subtasks.length > 0 ? (
              <span className="text-xs text-text-muted">
                {t.subtasksDone(done, subtasks.length)}
              </span>
            ) : null}
          </div>
          {subtasks.length === 0 ? (
            <p className="text-xs text-text-muted">{t.noSubtasks}</p>
          ) : (
            <ul className="flex flex-col gap-1" aria-label={t.subtasks}>
              {subtasks.map((sub) => (
                <li key={sub.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5">
                  <CompletionCheckbox
                    title={sub.title}
                    checked={sub.completed}
                    disabled
                    onChange={() => undefined}
                  />
                  <span
                    className={
                      sub.completed
                        ? "text-sm text-text-muted line-through"
                        : "text-sm text-text-primary"
                    }
                  >
                    {sub.title}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
