import { useState } from "react";
import {
  CalendarDays,
  GraduationCap,
  Info,
  NotebookPen,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import {
  Button,
  Field,
  IconButton,
  Input,
  SegmentedControl,
  Textarea,
} from "@/components/ui/primitives";
import { TaskValidationError } from "@/domain/task-rules";
import { isDetailOverdue, isTrackedKind, type DetailInput } from "@/domain/task-details";
import {
  DETAIL_KINDS,
  DETAIL_STATUSES,
  type DetailKind,
  type DetailStatus,
  type TaskDetail,
} from "@/domain/types";
import { useDetailMutations, useTaskDetails, localToday } from "@/hooks/data";
import { translateError } from "@/i18n/common";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { cn } from "@/lib/cn";
import { relativeDayLabel } from "@/lib/format";

const messages = defineMessages({
  en: {
    heading: "Task details",
    empty: "Add information, notes, assignments or exams that belong to this task.",
    add: "Add detail",
    kind: "Kind of information",
    kinds: { info: "Information", note: "Note", assignment: "Assignment", exam: "Exam" },
    title: "Title",
    titlePlaceholder: {
      info: "e.g. Room B2.04",
      note: "e.g. Bring the calculator",
      assignment: "e.g. Exercise 3, chapter 2",
      exam: "e.g. Mid-term test",
    },
    content: "Content",
    contentPlaceholder: "Details (optional)",
    dueDate: "Deadline",
    status: "Progress",
    statuses: { todo: "Not started", inProgress: "In progress", done: "Done" },
    overdue: "Overdue",
    due: (day: string) => `Due ${day}`,
    save: "Save",
    cancel: "Cancel",
    edit: "Edit detail",
    remove: "Delete detail",
    count: (done: number, total: number) => `${done}/${total} done`,
  },
  vi: {
    heading: "Chi tiết công việc",
    empty: "Thêm thông tin, ghi chú, bài tập hoặc bài kiểm tra thuộc công việc này.",
    add: "Thêm chi tiết",
    kind: "Loại thông tin",
    kinds: { info: "Thông tin", note: "Ghi chú", assignment: "Bài tập", exam: "Kiểm tra" },
    title: "Tiêu đề",
    titlePlaceholder: {
      info: "VD: Phòng B2.04",
      note: "VD: Mang theo máy tính",
      assignment: "VD: Bài 3, chương 2",
      exam: "VD: Kiểm tra giữa kỳ",
    },
    content: "Nội dung",
    contentPlaceholder: "Mô tả thêm (không bắt buộc)",
    dueDate: "Hạn nộp",
    status: "Tiến độ",
    statuses: { todo: "Chưa làm", inProgress: "Đang làm", done: "Đã xong" },
    overdue: "Quá hạn",
    due: (day: string) => `Hạn ${day}`,
    save: "Lưu",
    cancel: "Hủy",
    edit: "Sửa chi tiết",
    remove: "Xóa chi tiết",
    count: (done: number, total: number) => `Xong ${done}/${total}`,
  },
  zh: {
    heading: "任务详情",
    empty: "添加属于此任务的信息、笔记、作业或考试。",
    add: "添加详情",
    kind: "信息类型",
    kinds: { info: "信息", note: "笔记", assignment: "作业", exam: "考试" },
    title: "标题",
    titlePlaceholder: {
      info: "例如：B2.04 教室",
      note: "例如：带计算器",
      assignment: "例如：第二章 练习 3",
      exam: "例如：期中考试",
    },
    content: "内容",
    contentPlaceholder: "补充说明（可选）",
    dueDate: "截止日期",
    status: "进度",
    statuses: { todo: "未开始", inProgress: "进行中", done: "已完成" },
    overdue: "已逾期",
    due: (day: string) => `截止 ${day}`,
    save: "保存",
    cancel: "取消",
    edit: "编辑详情",
    remove: "删除详情",
    count: (done: number, total: number) => `已完成 ${done}/${total}`,
  },
});

const KIND_STYLE: Record<DetailKind, { icon: LucideIcon; color: string }> = {
  info: { icon: Info, color: "#5fa8f5" },
  note: { icon: StickyNote, color: "#e9b949" },
  assignment: { icon: NotebookPen, color: "#a78bfa" },
  exam: { icon: GraduationCap, color: "#f47f9b" },
};

const STATUS_COLOR: Record<DetailStatus, string> = {
  todo: "var(--text-muted)",
  inProgress: "#e9b949",
  done: "var(--success)",
};

const EMPTY: DetailInput = {
  kind: "assignment",
  title: "",
  content: null,
  dueDate: null,
  status: "todo",
};

/** The "Task details" section of the details panel: information, notes, assignments, exams. */
export function TaskDetailsSection({ taskId }: { taskId: string }) {
  const t = useMessages(messages);
  const { data: details = [] } = useTaskDetails(taskId);
  const mutations = useDetailMutations(taskId);
  /** "new", the id being edited, or null. */
  const [editing, setEditing] = useState<string | null>(null);
  const today = localToday();
  const tracked = details.filter((d) => isTrackedKind(d.kind));

  return (
    <section aria-labelledby="details-heading" className="mt-8 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 id="details-heading" className="text-sm font-semibold text-text-primary">
          {t.heading}
        </h3>
        <div className="flex items-center gap-2">
          {tracked.length > 0 ? (
            <span className="text-xs text-text-muted">
              {t.count(tracked.filter((d) => d.status === "done").length, tracked.length)}
            </span>
          ) : null}
          {editing !== "new" ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing("new");
              }}
            >
              <Plus size={14} aria-hidden="true" />
              {t.add}
            </Button>
          ) : null}
        </div>
      </div>

      {details.length === 0 && editing !== "new" ? (
        <p className="text-xs text-text-muted">{t.empty}</p>
      ) : null}

      <ul className="flex flex-col gap-2" aria-label={t.heading}>
        {details.map((detail) =>
          editing === detail.id ? (
            <li key={detail.id}>
              <DetailEditor
                initial={detail}
                onCancel={() => {
                  setEditing(null);
                }}
                onSave={(input) =>
                  mutations.update.mutateAsync({ id: detail.id, input }).then(() => {
                    setEditing(null);
                  })
                }
              />
            </li>
          ) : (
            <DetailCard
              key={detail.id}
              detail={detail}
              today={today}
              onEdit={() => {
                setEditing(detail.id);
              }}
              onDelete={() => {
                mutations.remove.mutate(detail.id);
              }}
              onStatus={(status) => {
                mutations.update.mutate({ id: detail.id, input: { ...detail, status } });
              }}
            />
          ),
        )}
      </ul>

      {editing === "new" ? (
        <DetailEditor
          initial={EMPTY}
          onCancel={() => {
            setEditing(null);
          }}
          onSave={(input) =>
            mutations.add.mutateAsync(input).then(() => {
              setEditing(null);
            })
          }
        />
      ) : null}
    </section>
  );
}

function KindChip({ kind }: { kind: DetailKind }) {
  const t = useMessages(messages);
  const { icon: Icon, color } = KIND_STYLE[kind];
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
      style={{ color, background: `color-mix(in srgb, ${color} 16%, transparent)` }}
    >
      <Icon size={12} aria-hidden="true" />
      {t.kinds[kind]}
    </span>
  );
}

function DetailCard({
  detail,
  today,
  onEdit,
  onDelete,
  onStatus,
}: {
  detail: TaskDetail;
  today: string;
  onEdit: () => void;
  onDelete: () => void;
  onStatus: (status: DetailStatus) => void;
}) {
  const t = useMessages(messages);
  const tracked = isTrackedKind(detail.kind);
  const overdue = isDetailOverdue(detail, today);
  const done = tracked && detail.status === "done";
  return (
    <li className="glass-chip group flex flex-col gap-2 rounded-2xl p-3 animate-[nexdo-fade-in_200ms_var(--ease-out)]">
      <div className="flex items-start gap-2">
        <KindChip kind={detail.kind} />
        <p
          className={cn(
            "min-w-0 flex-1 text-sm font-medium break-words",
            done ? "text-text-muted line-through" : "text-text-primary",
          )}
        >
          {detail.title}
        </p>
        <div className="-mt-1 -mr-1 flex shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          <IconButton label={t.edit} onClick={onEdit} className="h-7 w-7">
            <Pencil size={13} />
          </IconButton>
          <IconButton label={t.remove} onClick={onDelete} className="h-7 w-7">
            <Trash2 size={13} />
          </IconButton>
        </div>
      </div>
      {detail.content ? (
        <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words text-text-secondary">
          {detail.content}
        </p>
      ) : null}
      {tracked ? (
        <div className="flex flex-wrap items-center gap-2">
          {detail.dueDate ? (
            <span
              className={cn(
                "inline-flex items-center gap-1 text-xs",
                overdue ? "font-medium text-danger" : "text-text-secondary",
              )}
            >
              <CalendarDays size={12} aria-hidden="true" />
              {t.due(relativeDayLabel(detail.dueDate, today))}
              {overdue ? ` · ${t.overdue}` : null}
            </span>
          ) : null}
          <div className="ml-auto">
            <SegmentedControl<DetailStatus>
              label={t.status}
              value={detail.status}
              onChange={onStatus}
              options={DETAIL_STATUSES.map((s) => ({
                value: s,
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: STATUS_COLOR[s] }}
                      aria-hidden="true"
                    />
                    {t.statuses[s]}
                  </span>
                ),
              }))}
            />
          </div>
        </div>
      ) : null}
    </li>
  );
}

function DetailEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: DetailInput;
  onSave: (input: DetailInput) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useMessages(messages);
  const [value, setValue] = useState<DetailInput>({
    kind: initial.kind,
    title: initial.title,
    content: initial.content,
    dueDate: initial.dueDate,
    status: initial.status,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const tracked = isTrackedKind(value.kind);
  const set = (patch: Partial<DetailInput>) => {
    setValue((v) => ({ ...v, ...patch }));
  };

  return (
    <form
      className="glass-chip flex flex-col gap-3 rounded-2xl p-3 animate-[nexdo-pop-in_180ms_var(--ease-out)]"
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setSaving(true);
        onSave(value)
          .catch((err: unknown) => {
            if (err instanceof TaskValidationError) setErrors({ ...err.issues });
            else setErrors({ form: err instanceof Error ? err.message : String(err) });
          })
          .finally(() => {
            setSaving(false);
          });
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-text-secondary">{t.kind}</span>
        <div role="radiogroup" aria-label={t.kind} className="grid grid-cols-4 gap-1.5">
          {DETAIL_KINDS.map((kind) => {
            const { icon: Icon, color } = KIND_STYLE[kind];
            const checked = value.kind === kind;
            return (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => {
                  set({ kind });
                }}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[11px] transition-[background-color,border-color,color,box-shadow] duration-150",
                  checked
                    ? "glass-chip-active text-text-primary"
                    : "glass-chip text-text-secondary hover:text-text-primary",
                )}
              >
                <Icon size={15} style={{ color }} aria-hidden="true" />
                {t.kinds[kind]}
              </button>
            );
          })}
        </div>
      </div>

      <Field label={t.title} error={errors["title"] && translateError(errors["title"])}>
        <Input
          autoFocus
          value={value.title}
          maxLength={200}
          placeholder={t.titlePlaceholder[value.kind]}
          onChange={(e) => {
            set({ title: e.target.value });
          }}
        />
      </Field>
      <Field label={t.content} error={errors["content"] && translateError(errors["content"])}>
        <Textarea
          value={value.content ?? ""}
          maxLength={5000}
          placeholder={t.contentPlaceholder}
          onChange={(e) => {
            set({ content: e.target.value });
          }}
        />
      </Field>

      {tracked ? (
        <>
          <Field label={t.dueDate} error={errors["dueDate"] && translateError(errors["dueDate"])}>
            <Input
              type="date"
              value={value.dueDate ?? ""}
              onChange={(e) => {
                set({ dueDate: e.target.value || null });
              }}
            />
          </Field>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-text-secondary">{t.status}</span>
            <SegmentedControl<DetailStatus>
              stretch
              label={t.status}
              value={value.status}
              onChange={(status) => {
                set({ status });
              }}
              options={DETAIL_STATUSES.map((s) => ({ value: s, label: t.statuses[s] }))}
            />
          </div>
        </>
      ) : null}

      {errors["form"] ? (
        <p role="alert" className="text-xs text-danger">
          {translateError(errors["form"])}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel}>
          {t.cancel}
        </Button>
        <Button size="sm" variant="primary" type="submit" disabled={saving}>
          {t.save}
        </Button>
      </div>
    </form>
  );
}
