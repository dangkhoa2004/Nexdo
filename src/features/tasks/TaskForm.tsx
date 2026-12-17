import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { CalendarDays, Clock, Clock3 } from "lucide-react";
import {
  Field,
  Input,
  Select,
  Textarea,
  Button,
  SegmentedControl,
} from "@/components/ui/primitives";
import { TaskValidationError, validateTaskInput, type TaskInput } from "@/domain/task-rules";
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskCategory,
  type RecurrenceFrequency,
  type Task,
  type TaskPriority,
  type TaskStatus,
  type AppSettings,
  DEFAULT_SETTINGS,
} from "@/domain/types";
import { TimePicker } from "@/components/ui/TimePicker";
import { StatusBadge } from "./StatusBadge";
import { PriorityBadge } from "./priority";
import { CATEGORY_STYLE, categoryMessages } from "./categories";
import { cn } from "@/lib/cn";
import { describeRecurrence } from "@/i18n/recurrence";
import { common, translateError } from "@/i18n/common";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { useProjects, useSaveTask } from "@/hooks/data";
import { useSettings } from "@/hooks/use-settings";

export interface TaskFormValues {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  projectId: string;
  dueDate: string;
  /** All day, a start time only, or a start and an end time. */
  timeMode: TimeMode;
  dueTime: string;
  endTime: string;
  category: TaskCategory;
  startDate: string;
  reminder: string;
  frequency: "" | RecurrenceFrequency;
  interval: string;
  weekdays: string[];
  recurrenceEnd: string;
  tags: string;
}

export type TimeMode = "allDay" | "start" | "range";
const TIME_MODES: readonly TimeMode[] = ["allDay", "start", "range"];

/** Monday first; values follow getDay() (0 = Sunday). */
const WEEKDAY_VALUES = [1, 2, 3, 4, 5, 6, 0];
const REMINDER_VALUES = ["", "0", "5", "15", "30", "60", "1440"] as const;

export const reminderMessages = defineMessages({
  en: {
    "": "No reminder",
    "0": "At due time",
    "5": "5 minutes before",
    "15": "15 minutes before",
    "30": "30 minutes before",
    "60": "1 hour before",
    "1440": "1 day before",
  } satisfies Record<(typeof REMINDER_VALUES)[number], string>,
  vi: {
    "": "Không nhắc",
    "0": "Đúng giờ đến hạn",
    "5": "Trước 5 phút",
    "15": "Trước 15 phút",
    "30": "Trước 30 phút",
    "60": "Trước 1 giờ",
    "1440": "Trước 1 ngày",
  },
  zh: {
    "": "不提醒",
    "0": "到期时",
    "5": "提前 5 分钟",
    "15": "提前 15 分钟",
    "30": "提前 30 分钟",
    "60": "提前 1 小时",
    "1440": "提前 1 天",
  },
});

const messages = defineMessages({
  en: {
    editTask: "Edit task",
    newTask: "New task",
    title: "Title",
    titlePlaceholder: "What needs doing?",
    description: "Description",
    descriptionPlaceholder: "Add details (optional)",
    status: "Status",
    priority: "Priority",
    project: "Project",
    noProject: "Inbox (no project)",
    dueDate: "Due date",
    time: "Time",
    timeModes: { allDay: "All day", start: "Start time", range: "Start – end" } satisfies Record<
      TimeMode,
      string
    >,
    startTime: "Start time",
    endTime: "End time",
    category: "Category",
    optional: "Optional",
    setDateFirst: "Set a date first",
    startDate: "Start date",
    reminder: "Reminder",
    needsDueDate: "Needs a due date",
    repeat: "Repeat",
    schedule: "Schedule",
    noRepeat: "Does not repeat",
    daily: "Daily",
    weekly: "Weekly on selected days",
    weekdays: "Every weekday (Mon–Fri)",
    monthly: "Monthly (every 30 days)",
    custom: "Every N days",
    everyDays: "Every (days)",
    everyWeeks: "Every (weeks)",
    everyMonths: "Every (months of 30 days)",
    daysOfWeek: "Days of the week",
    endsOn: "Ends on (optional)",
    repeatNote:
      "Completing an occurrence moves the task to its next date; missed dates are skipped.",
    couldNotSave: "Could not save the task.",
    saveChanges: "Save changes",
    create: "Create task",
  },
  vi: {
    editTask: "Sửa công việc",
    newTask: "Công việc mới",
    title: "Tiêu đề",
    titlePlaceholder: "Bạn cần làm gì?",
    description: "Mô tả",
    descriptionPlaceholder: "Thêm chi tiết (không bắt buộc)",
    status: "Trạng thái",
    priority: "Độ ưu tiên",
    project: "Dự án",
    noProject: "Hộp thư (không thuộc dự án)",
    dueDate: "Ngày đến hạn",
    time: "Thời gian",
    timeModes: { allDay: "Cả ngày", start: "Giờ bắt đầu", range: "Bắt đầu – kết thúc" },
    startTime: "Giờ bắt đầu",
    endTime: "Giờ kết thúc",
    category: "Loại công việc",
    optional: "Không bắt buộc",
    setDateFirst: "Chọn ngày trước",
    startDate: "Ngày bắt đầu",
    reminder: "Nhắc nhở",
    needsDueDate: "Cần có ngày đến hạn",
    repeat: "Lặp lại",
    schedule: "Lịch lặp",
    noRepeat: "Không lặp lại",
    daily: "Hằng ngày",
    weekly: "Hằng tuần vào các ngày đã chọn",
    weekdays: "Mọi ngày làm việc (T2–T6)",
    monthly: "Hằng tháng (mỗi 30 ngày)",
    custom: "Mỗi N ngày",
    everyDays: "Mỗi (ngày)",
    everyWeeks: "Mỗi (tuần)",
    everyMonths: "Mỗi (tháng, 30 ngày/tháng)",
    daysOfWeek: "Các ngày trong tuần",
    endsOn: "Kết thúc vào (không bắt buộc)",
    repeatNote:
      "Hoàn thành một lần sẽ chuyển công việc sang ngày kế tiếp; các ngày bị lỡ sẽ được bỏ qua.",
    couldNotSave: "Không lưu được công việc.",
    saveChanges: "Lưu thay đổi",
    create: "Tạo công việc",
  },
  zh: {
    editTask: "编辑任务",
    newTask: "新建任务",
    title: "标题",
    titlePlaceholder: "需要做什么？",
    description: "描述",
    descriptionPlaceholder: "添加详情（可选）",
    status: "状态",
    priority: "优先级",
    project: "项目",
    noProject: "收件箱（无项目）",
    dueDate: "截止日期",
    time: "时间",
    timeModes: { allDay: "全天", start: "开始时间", range: "开始 – 结束" },
    startTime: "开始时间",
    endTime: "结束时间",
    category: "类别",
    optional: "可选",
    setDateFirst: "请先设置日期",
    startDate: "开始日期",
    reminder: "提醒",
    needsDueDate: "需要截止日期",
    repeat: "重复",
    schedule: "重复规则",
    noRepeat: "不重复",
    daily: "每天",
    weekly: "每周的指定日期",
    weekdays: "每个工作日（周一至周五）",
    monthly: "每月（每 30 天）",
    custom: "每 N 天",
    everyDays: "间隔（天）",
    everyWeeks: "间隔（周）",
    everyMonths: "间隔（月，每月 30 天）",
    daysOfWeek: "星期",
    endsOn: "结束日期（可选）",
    repeatNote: "完成一次后任务会移到下一个日期；错过的日期会被跳过。",
    couldNotSave: "无法保存任务。",
    saveChanges: "保存更改",
    create: "创建任务",
  },
});

export function valuesFromTask(
  task: Task | null,
  settings: AppSettings,
  defaults: Partial<TaskInput> = {},
): TaskFormValues {
  const r = task?.recurrence ?? null;
  const base: TaskFormValues = {
    title: task?.title ?? defaults.title ?? "",
    description: task?.description ?? defaults.description ?? "",
    status: task?.status ?? "todo",
    priority: task?.priority ?? defaults.priority ?? settings.defaultPriority,
    projectId: task?.projectId ?? defaults.projectId ?? "",
    dueDate: task?.dueDate ?? defaults.dueDate ?? "",
    timeMode: timeModeOf(task?.dueTime ?? defaults.dueTime, task?.endTime ?? defaults.endTime),
    dueTime: task?.dueTime ?? defaults.dueTime ?? "",
    endTime: task?.endTime ?? defaults.endTime ?? "",
    category: task?.category ?? defaults.category ?? "other",
    startDate: task?.startDate ?? defaults.startDate ?? "",
    reminder:
      task?.reminder !== undefined && task?.reminder !== null
        ? String(task.reminder.offsetMinutes)
        : defaults.reminderOffsetMinutes !== undefined && defaults.reminderOffsetMinutes !== null
          ? String(defaults.reminderOffsetMinutes)
          : "",
    frequency: r?.frequency ?? "",
    interval: String(r?.interval ?? 1),
    weekdays: (r?.weekdays ?? []).map(String),
    recurrenceEnd: r?.endDate ?? "",
    tags: (task?.tags ?? defaults.tags ?? []).join(", "),
  };
  return base;
}

/** Converts form strings into the domain input shape (empty strings become null). */
export function toTaskInput(v: TaskFormValues): TaskInput {
  const nullable = (s: string) => (s.trim() === "" ? null : s.trim());
  // Time, reminder and repeat only exist alongside a due date; the form disables them otherwise,
  // so their stale values must not reach validation.
  const hasDue = v.dueDate.trim() !== "";
  const frequency = hasDue && v.frequency !== "" ? v.frequency : null;
  return {
    title: v.title,
    description: nullable(v.description),
    status: v.status,
    priority: v.priority,
    projectId: nullable(v.projectId),
    dueDate: nullable(v.dueDate),
    dueTime: hasDue && v.timeMode !== "allDay" ? nullable(v.dueTime) : null,
    endTime: hasDue && v.timeMode === "range" ? nullable(v.endTime) : null,
    category: v.category,
    startDate: nullable(v.startDate),
    reminderOffsetMinutes: hasDue && v.reminder !== "" ? Number(v.reminder) : null,
    recurrence: frequency
      ? {
          frequency,
          interval: frequency === "weekdays" ? 1 : Math.max(1, Math.floor(Number(v.interval) || 1)),
          weekdays:
            frequency === "weekly" || frequency === "weekdays" ? v.weekdays.map(Number) : [],
          endDate: nullable(v.recurrenceEnd),
        }
      : null,
    tags: v.tags
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0),
  };
}

const FIELD_FOR_ISSUE: Record<string, keyof TaskFormValues> = {
  title: "title",
  description: "description",
  dueDate: "dueDate",
  dueTime: "dueTime",
  endTime: "endTime",
  startDate: "startDate",
  reminderOffsetMinutes: "reminder",
  recurrence: "frequency",
  tags: "tags",
  status: "status",
  priority: "priority",
};

export function TaskForm({
  task,
  defaults,
  onSaved,
  onCancel,
  autoFocusTitle = true,
  formId = "task-form",
}: {
  task: Task | null;
  defaults?: Partial<TaskInput>;
  onSaved: (task: Task) => void;
  onCancel?: () => void;
  autoFocusTitle?: boolean;
  formId?: string;
}) {
  const { data: settings } = useSettings();
  const { data: projects = [] } = useProjects(false);
  const save = useSaveTask();
  const t = useMessages(messages);
  const c = useMessages(common);
  const reminderLabels = useMessages(reminderMessages);
  const form = useForm<TaskFormValues>({
    defaultValues: valuesFromTask(task, settings ?? valuesDefaultSettings(), defaults),
  });
  const {
    register,
    handleSubmit,
    watch,
    setError,
    setValue,
    getValues,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = form;

  useEffect(() => {
    reset(valuesFromTask(task, settings ?? valuesDefaultSettings(), defaults));
    // Only reset when the edited task changes, not on every settings refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id]);

  const frequency = watch("frequency");
  const hasDue = Boolean(watch("dueDate"));
  const timeMode = watch("timeMode");
  const category = watch("category");
  const categoryLabels = useMessages(categoryMessages);
  // Watched so the reminder Select re-renders when the default offset is filled in below.
  watch("reminder");

  // New tasks: when a due date is first set, prefill the default reminder from Settings.
  useEffect(() => {
    if (task || !hasDue || !settings) return;
    if (getValues("reminder") === "") {
      setValue("reminder", String(settings.reminderDefaultOffsetMinutes));
    }
  }, [hasDue, task, settings, getValues, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      const input = toTaskInput(values);
      validateTaskInput(input);
      const saved = await save.mutateAsync({ id: task?.id ?? null, input });
      onSaved(saved);
    } catch (error) {
      if (error instanceof TaskValidationError) {
        for (const [issueKey, message] of Object.entries(error.issues)) {
          const field = FIELD_FOR_ISSUE[issueKey.split(".")[0] ?? ""] ?? "title";
          setError(field, { type: "validate", message });
        }
        return;
      }
      setError("title", {
        type: "server",
        message: error instanceof Error ? error.message : t.couldNotSave,
      });
    }
  });

  return (
    <form
      id={formId}
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-4"
      aria-label={task ? t.editTask : t.newTask}
    >
      <Field label={t.title} error={tr(errors.title?.message)}>
        <Input
          {...register("title", { required: "Title is required." })}
          autoFocus={autoFocusTitle}
          maxLength={200}
          placeholder={t.titlePlaceholder}
          aria-invalid={Boolean(errors.title)}
        />
      </Field>

      <Field label={t.description} error={tr(errors.description?.message)}>
        <Textarea {...register("description")} rows={3} placeholder={t.descriptionPlaceholder} />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label={t.status}>
          <Select
            {...register("status")}
            className="h-10"
            renderItem={(value) => <StatusBadge status={value as TaskStatus} size="sm" />}
          >
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {c.status[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.priority} error={tr(errors.priority?.message)}>
          <Select
            {...register("priority")}
            renderItem={(value) => <PriorityBadge priority={value as TaskPriority} />}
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
        <Select {...register("projectId")}>
          <option value="">{t.noProject}</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>

      <fieldset className="flex flex-col gap-2" aria-label={t.category}>
        <legend className="mb-1.5 text-xs font-medium text-text-secondary">{t.category}</legend>
        <div role="radiogroup" aria-label={t.category} className="grid grid-cols-5 gap-1.5">
          {TASK_CATEGORIES.map((value) => {
            const { icon: Icon, color } = CATEGORY_STYLE[value];
            const checked = category === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => {
                  setValue("category", value, { shouldDirty: true });
                }}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[11px] transition-[background-color,border-color,color,box-shadow] duration-150",
                  checked
                    ? "glass-chip-active text-text-primary"
                    : "glass-chip text-text-secondary hover:bg-surface-hover hover:text-text-primary",
                )}
              >
                <Icon size={18} aria-hidden="true" style={{ color }} />
                <span className="w-full truncate text-center">{categoryLabels[value]}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-4">
        <Field label={t.dueDate} error={tr(errors.dueDate?.message)}>
          <Input type="date" {...register("dueDate")} aria-invalid={Boolean(errors.dueDate)} />
        </Field>
        <Field label={t.startDate} error={tr(errors.startDate?.message)}>
          <Input type="date" {...register("startDate")} />
        </Field>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-secondary">{t.time}</span>
          {hasDue ? null : <span className="text-xs text-text-muted">{t.setDateFirst}</span>}
        </div>
        <SegmentedControl<TimeMode>
          stretch
          label={t.time}
          value={timeMode}
          disabled={!hasDue}
          options={TIME_MODES.map((m) => ({
            value: m,
            label: (
              <span className="inline-flex items-center gap-1.5">
                {m === "allDay" ? (
                  <CalendarDays size={13} aria-hidden="true" />
                ) : m === "start" ? (
                  <Clock size={13} aria-hidden="true" />
                ) : (
                  <Clock3 size={13} aria-hidden="true" />
                )}
                {t.timeModes[m]}
              </span>
            ),
          }))}
          onChange={(m) => {
            setValue("timeMode", m, { shouldDirty: true });
          }}
        />
        {hasDue && timeMode !== "allDay" ? (
          <div className="grid grid-cols-2 gap-4">
            <Field label={t.startTime} error={tr(errors.dueTime?.message)}>
              <Controller
                control={control}
                name="dueTime"
                render={({ field }) => (
                  <TimePicker
                    label={t.startTime}
                    value={field.value}
                    onChange={field.onChange}
                    invalid={Boolean(errors.dueTime)}
                  />
                )}
              />
            </Field>
            {timeMode === "range" ? (
              <Field label={t.endTime} error={tr(errors.endTime?.message)}>
                <Controller
                  control={control}
                  name="endTime"
                  render={({ field }) => (
                    <TimePicker
                      label={t.endTime}
                      value={field.value}
                      onChange={field.onChange}
                      invalid={Boolean(errors.endTime)}
                    />
                  )}
                />
              </Field>
            ) : null}
          </div>
        ) : null}
      </div>

      <Field
        label={t.reminder}
        error={tr(errors.reminder?.message)}
        hint={hasDue ? undefined : t.needsDueDate}
      >
        <Select {...register("reminder")} disabled={!hasDue}>
          {REMINDER_VALUES.map((v) => (
            <option key={v} value={v}>
              {reminderLabels[v]}
            </option>
          ))}
        </Select>
      </Field>

      <fieldset className="flex flex-col gap-3 rounded-xl border border-border p-4">
        <legend className="px-1 text-xs font-medium text-text-secondary">{t.repeat}</legend>
        <Field label={t.schedule} error={tr(errors.frequency?.message)}>
          <Select {...register("frequency")} disabled={!hasDue}>
            <option value="">{t.noRepeat}</option>
            <option value="daily">{t.daily}</option>
            <option value="weekly">{t.weekly}</option>
            <option value="weekdays">{t.weekdays}</option>
            <option value="monthly">{t.monthly}</option>
            <option value="custom">{t.custom}</option>
          </Select>
        </Field>
        {frequency === "custom" || frequency === "monthly" || frequency === "weekly" ? (
          <Field
            label={
              frequency === "custom"
                ? t.everyDays
                : frequency === "weekly"
                  ? t.everyWeeks
                  : t.everyMonths
            }
          >
            <Input type="number" min={1} max={366} {...register("interval")} />
          </Field>
        ) : null}
        {frequency === "weekly" ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label={t.daysOfWeek}>
            {WEEKDAY_VALUES.map((d) => (
              <label
                key={d}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs text-text-secondary has-[:checked]:border-primary has-[:checked]:text-text-primary"
              >
                <input
                  type="checkbox"
                  value={String(d)}
                  {...register("weekdays")}
                  className="sr-only"
                />
                {c.weekdaysShort[d]}
              </label>
            ))}
          </div>
        ) : null}
        {frequency ? (
          <Field label={t.endsOn} error={tr(errors.recurrenceEnd?.message)}>
            <Input type="date" {...register("recurrenceEnd")} />
          </Field>
        ) : null}
        {frequency ? (
          <p className="text-xs text-text-muted">
            {describeRecurrence({
              frequency,
              interval: Math.max(1, Number(watch("interval")) || 1),
              weekdays: watch("weekdays").map(Number),
              endDate: null,
            })}
            . {t.repeatNote}
          </p>
        ) : null}
      </fieldset>

      {errors.title?.type === "server" ? (
        <p role="alert" className="text-sm text-danger">
          {tr(errors.title.message)}
        </p>
      ) : null}

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button onClick={onCancel} disabled={isSubmitting}>
            {c.actions.cancel}
          </Button>
        ) : null}
        <Button variant="primary" type="submit" disabled={isSubmitting}>
          {task ? t.saveChanges : t.create}
        </Button>
      </div>
    </form>
  );
}

function timeModeOf(start: string | null | undefined, end: string | null | undefined): TimeMode {
  if (!start) return "allDay";
  return end ? "range" : "start";
}

function valuesDefaultSettings(): AppSettings {
  return DEFAULT_SETTINGS;
}

/** Validation messages come from the domain in English. */
function tr(message: string | undefined): string | undefined {
  return message ? translateError(message) : undefined;
}
