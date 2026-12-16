import { useEffect, useRef, useState } from "react";
import { Button, Dialog, Field, Input, Select } from "@/components/ui/primitives";
import { useSaveTask, useProjects, localToday } from "@/hooks/data";
import { useSettings } from "@/hooks/use-settings";
import { useUiStore } from "@/stores/ui-store";
import { TASK_PRIORITIES, type TaskPriority } from "@/domain/types";
import { PriorityBadge } from "./priority";
import { TaskValidationError, validateTaskInput } from "@/domain/task-rules";
import { common, translateError } from "@/i18n/common";
import { useMessages } from "@/i18n/react";
import { taskMessages } from "./messages";
import { useRepos } from "@/app/repo-context";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invalidateDomains } from "@/hooks/data";

/** Global Quick Add. Opened by Ctrl+Alt+N (system-wide), the tray menu, or Ctrl+N in the app. */
export function QuickAddDialog() {
  const open = useUiStore((s) => s.quickAddOpen);
  const close = useUiStore((s) => s.closeQuickAdd);
  const t = useMessages(taskMessages).quickAdd;
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) close();
      }}
      title={t.title}
      description={t.description}
    >
      {open ? <QuickAddForm onDone={close} /> : null}
    </Dialog>
  );
}

function QuickAddForm({ onDone }: { onDone: () => void }) {
  const { data: settings } = useSettings();
  const { data: projects = [] } = useProjects(false);
  const save = useSaveTask();
  const t = useMessages(taskMessages).quickAdd;
  const c = useMessages(common);
  const { myDay } = useRepos();
  const qc = useQueryClient();
  const addToMyDay = useMutation({
    mutationFn: (id: string) => myDay.add(id, localToday()),
    onSuccess: () => invalidateDomains(qc, ["myDay"]),
  });
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<TaskPriority>(settings?.defaultPriority ?? "none");
  const [projectId, setProjectId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [todayToo, setTodayToo] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = async () => {
    try {
      const input = validateTaskInput({
        title,
        description: null,
        status: "todo",
        priority,
        projectId: projectId || null,
        dueDate: dueDate || null,
        dueTime: null,
        startDate: null,
        reminderOffsetMinutes: null,
        recurrence: null,
        tags: [],
      });
      const task = await save.mutateAsync({ id: null, input });
      if (todayToo) await addToMyDay.mutateAsync(task.id);
      setTitle("");
      onDone();
    } catch (e) {
      if (e instanceof TaskValidationError)
        setError(translateError(Object.values(e.issues)[0] ?? t.checkDetails));
      else setError(e instanceof Error ? translateError(e.message) : t.couldNotCreate);
    }
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void submit();
      }}
    >
      <Field label={t.task} error={error ?? undefined}>
        <Input
          ref={inputRef}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setError(null);
          }}
          placeholder={t.placeholder}
          maxLength={200}
          aria-label={t.taskTitle}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.dueDate}>
          <Input
            type="date"
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
            }}
          />
        </Field>
        <Field label={t.priority}>
          <Select
            value={priority}
            renderItem={(value) => <PriorityBadge priority={value as TaskPriority} />}
            onChange={(e) => {
              setPriority(e.target.value as TaskPriority);
            }}
          >
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {c.priority[p]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={t.project}>
        <Select
          value={projectId}
          onChange={(e) => {
            setProjectId(e.target.value);
          }}
        >
          <option value="">{c.inbox}</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>
      <label className="flex items-center gap-2 text-sm text-text-secondary">
        <input
          type="checkbox"
          checked={todayToo}
          onChange={(e) => {
            setTodayToo(e.target.checked);
          }}
          className="accent-[var(--primary)]"
        />
        {t.alsoMyDay}
      </label>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-text-muted">{t.shortcut}</span>
        <div className="flex gap-2">
          <Button onClick={onDone}>{c.actions.cancel}</Button>
          <Button variant="primary" type="submit" disabled={save.isPending}>
            {t.add}
          </Button>
        </div>
      </div>
    </form>
  );
}
