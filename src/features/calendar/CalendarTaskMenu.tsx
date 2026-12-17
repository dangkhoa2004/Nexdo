import type { ReactNode } from "react";
import { ContextMenu as ContextMenuPrimitive } from "radix-ui";
import { CircleCheck, Copy, Eye, RotateCcw, Trash2, type LucideIcon } from "lucide-react";
import type { Task } from "@/domain/types";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { cn } from "@/lib/cn";

const messages = defineMessages({
  en: {
    open: "View details",
    complete: "Mark as done",
    reopen: "Mark as not done",
    duplicate: "Duplicate",
    remove: "Delete",
  },
  vi: {
    open: "Xem chi tiết",
    complete: "Đánh dấu hoàn thành",
    reopen: "Đánh dấu chưa xong",
    duplicate: "Nhân bản",
    remove: "Xóa",
  },
  zh: {
    open: "查看详情",
    complete: "标记为完成",
    reopen: "标记为未完成",
    duplicate: "复制",
    remove: "删除",
  },
});

export interface CalendarTaskActions {
  onOpen: (id: string) => void;
  onToggleDone: (task: Task) => void;
  onDuplicate: (id: string) => void;
  onDelete: (task: Task) => void;
}

/** Right-click menu for a task on the calendar: view, complete, duplicate, delete. */
export function CalendarTaskMenu({
  task,
  actions,
  children,
}: {
  task: Task;
  actions: CalendarTaskActions;
  children: ReactNode;
}) {
  const t = useMessages(messages);
  if (task.historical) return <>{children}</>;
  const done = task.status === "completed";
  // A later occurrence has no stored record: completing it would act on the next real one.
  const showDone = !task.repeatInstance;
  return (
    <ContextMenuPrimitive.Root modal={false}>
      <ContextMenuPrimitive.Trigger asChild>{children}</ContextMenuPrimitive.Trigger>
      <ContextMenuPrimitive.Portal>
        <ContextMenuPrimitive.Content
          collisionPadding={8}
          className="glass-strong z-[100] flex min-w-48 flex-col gap-0.5 rounded-2xl p-1.5 animate-[nexdo-pop-in_140ms_var(--ease-out)]"
        >
          <p className="max-w-56 truncate px-3 pt-1 pb-1.5 text-xs font-medium text-text-muted">
            {task.title}
          </p>
          <Item
            icon={Eye}
            label={t.open}
            onSelect={() => {
              actions.onOpen(task.id);
            }}
          />
          {showDone ? (
            <Item
              icon={done ? RotateCcw : CircleCheck}
              label={done ? t.reopen : t.complete}
              onSelect={() => {
                actions.onToggleDone(task);
              }}
            />
          ) : null}
          <Item
            icon={Copy}
            label={t.duplicate}
            onSelect={() => {
              actions.onDuplicate(task.id);
            }}
          />
          <ContextMenuPrimitive.Separator className="mx-2 my-1 h-px bg-border" />
          <Item
            icon={Trash2}
            label={t.remove}
            danger
            onSelect={() => {
              actions.onDelete(task);
            }}
          />
        </ContextMenuPrimitive.Content>
      </ContextMenuPrimitive.Portal>
    </ContextMenuPrimitive.Root>
  );
}

function Item({
  icon: Icon,
  label,
  danger = false,
  onSelect,
}: {
  icon: LucideIcon;
  label: string;
  danger?: boolean;
  onSelect: () => void;
}) {
  return (
    <ContextMenuPrimitive.Item
      onSelect={onSelect}
      className={cn(
        "flex cursor-default items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm outline-none transition-colors duration-100",
        danger
          ? "text-danger data-[highlighted]:bg-[color-mix(in_srgb,var(--danger)_14%,transparent)]"
          : "text-text-primary data-[highlighted]:bg-surface-hover",
      )}
    >
      <Icon
        size={15}
        aria-hidden="true"
        className={cn("shrink-0", danger ? "text-danger" : "text-text-secondary")}
      />
      {label}
    </ContextMenuPrimitive.Item>
  );
}
