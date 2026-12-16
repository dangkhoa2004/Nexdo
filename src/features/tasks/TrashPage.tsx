import { useState } from "react";
import { Link } from "react-router";
import { Trash2 } from "lucide-react";
import { Button, Card, ConfirmDialog, EmptyState } from "@/components/ui/primitives";
import { useTrash, useTrashMutations } from "@/hooks/data";
import { formatInstant } from "@/lib/format";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";

const messages = defineMessages({
  en: {
    title: "Trash",
    empty: "Trash is empty",
    emptyBody: "Deleted tasks appear here until you remove them permanently.",
    restore: "Restore",
    deleteForever: "Delete forever",
    emptyTrash: "Empty trash",
    deleted: "Deleted",
    confirmTitle: "Delete permanently?",
    confirmBody: "This removes the selected task and its attachments permanently.",
    confirmAll: "Empty trash?",
    confirmAllBody: "All tasks in the trash and their attachments will be deleted permanently.",
    error: "The trash could not be updated.",
    loading: "Loading trash",
    back: "All tasks",
  },
  vi: {
    title: "Thùng rác",
    empty: "Thùng rác trống",
    emptyBody: "Công việc đã xóa nằm ở đây cho đến khi bạn xóa vĩnh viễn.",
    restore: "Khôi phục",
    deleteForever: "Xóa vĩnh viễn",
    emptyTrash: "Dọn thùng rác",
    deleted: "Đã xóa",
    confirmTitle: "Xóa vĩnh viễn?",
    confirmBody: "Công việc và tệp đính kèm sẽ bị xóa vĩnh viễn.",
    confirmAll: "Dọn thùng rác?",
    confirmAllBody: "Tất cả công việc và tệp đính kèm trong thùng rác sẽ bị xóa vĩnh viễn.",
    error: "Không cập nhật được thùng rác.",
    loading: "Đang tải thùng rác",
    back: "Tất cả công việc",
  },
  zh: {
    title: "回收站",
    empty: "回收站为空",
    emptyBody: "删除的任务会保留在这里，直到永久删除。",
    restore: "恢复",
    deleteForever: "永久删除",
    emptyTrash: "清空回收站",
    deleted: "删除于",
    confirmTitle: "永久删除？",
    confirmBody: "此任务及其附件将被永久删除。",
    confirmAll: "清空回收站？",
    confirmAllBody: "回收站中的所有任务及附件将被永久删除。",
    error: "无法更新回收站。",
    loading: "正在加载回收站",
    back: "全部任务",
  },
});

export function TrashPage() {
  const t = useMessages(messages);
  const { data: entries = [], isPending, isError } = useTrash();
  const mutations = useTrashMutations();
  const [confirm, setConfirm] = useState<{ ids: string[]; all: boolean } | null>(null);
  const [error, setError] = useState(false);
  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto px-8 py-7">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-text-primary">{t.title}</h1>
        {entries.length > 0 && (
          <Button
            variant="danger"
            size="sm"
            onClick={() => setConfirm({ ids: entries.map((e) => e.task.id), all: true })}
          >
            {t.emptyTrash}
          </Button>
        )}
      </div>
      {(isError || error || mutations.restore.isError || mutations.deleteForever.isError) && (
        <p role="alert" className="text-danger">
          {t.error}
        </p>
      )}
      {isPending ? (
        <p role="status">{t.loading}</p>
      ) : entries.length === 0 ? (
        <EmptyState icon={<Trash2 size={20} />} title={t.empty} description={t.emptyBody} />
      ) : (
        <Card className="flex flex-col">
          {entries.map(({ task, deletedAt }) => (
            <div
              key={task.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 last:border-b-0"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-text-primary">{task.title}</p>
                <p className="text-xs text-text-muted">
                  {t.deleted} · {formatInstant(deletedAt)}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    mutations.restore.mutate(task.id);
                  }}
                  disabled={mutations.restore.isPending}
                >
                  {t.restore}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => setConfirm({ ids: [task.id], all: false })}
                >
                  {t.deleteForever}
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}
      <Link className="text-sm text-primary hover:underline" to="/my-tasks/all">
        ← {t.back}
      </Link>
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        title={confirm?.all ? t.confirmAll : t.confirmTitle}
        description={confirm?.all ? t.confirmAllBody : t.confirmBody}
        confirmLabel={t.deleteForever}
        onConfirm={() => {
          if (!confirm) return;
          mutations.deleteForever.mutate(confirm.ids, { onError: () => setError(true) });
        }}
      />
    </div>
  );
}
