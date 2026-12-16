import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  Archive,
  ArchiveRestore,
  Briefcase,
  BookOpen,
  Code,
  Folder,
  Heart,
  Home,
  Pencil,
  Plus,
  Rocket,
  ShoppingCart,
  Star,
  Target,
  Trash2,
} from "lucide-react";
import {
  Button,
  ConfirmDialog,
  Dialog,
  Field,
  IconButton,
  Input,
  PageHeader,
  ProgressBar,
  Skeleton,
  Textarea,
  EmptyState,
} from "@/components/ui/primitives";
import { useProjectMutations, useProjectProgress, useProjects, useTasks } from "@/hooks/data";
import { TaskListPage } from "@/features/tasks/TaskListPage";
import type { Project } from "@/domain/types";
import { cn } from "@/lib/cn";
import type { ProjectInput } from "@/infrastructure/repositories/project-repository";
import { useRepos } from "@/app/repo-context";
import { useQuery } from "@tanstack/react-query";
import { common, translateError } from "@/i18n/common";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";

const messages = defineMessages({
  en: {
    title: "Projects",
    subtitle: "Group related tasks. Deleting a project never deletes its tasks.",
    showArchived: "Show archived",
    newProject: "New project",
    emptyTitle: "No projects yet",
    emptyBody: "Create a project to group tasks, such as Work, Home or a course.",
    create: "Create a project",
    archived: "Archived",
    noDescription: "No description",
    edit: (name: string) => `Edit ${name}`,
    progress: (name: string) => `${name} progress`,
    summary: (done: number, total: number, open: number) =>
      `${String(done)}/${String(total)} done · ${String(open)} open`,
    overdue: (n: number) => ` · ${String(n)} overdue`,
    open: "Open",
    couldNotSave: "Could not save the project.",
    editProject: "Edit project",
    name: "Name",
    description: "Description",
    color: "Color",
    colorOption: (c: string) => `Color ${c}`,
    icon: "Icon",
    iconOption: (k: string) => `Icon ${k}`,
    archive: "Archive",
    unarchive: "Unarchive",
    createProject: "Create project",
    confirmTitle: (name: string) => `Delete “${name}”?`,
    confirmBody:
      "The project is removed. Its tasks are NOT deleted: they move to your Inbox with their dates, subtasks and history intact.",
    deleteProject: "Delete project",
    notFound: "Project not found",
    maybeDeleted: "It may have been deleted.",
    back: "Back to projects",
    detailSummary: (done: number, total: number, percent: number) =>
      `${String(done)} of ${String(total)} tasks complete · ${String(percent)}%`,
    completion: "Project completion",
  },
  vi: {
    title: "Dự án",
    subtitle: "Nhóm các công việc liên quan. Xóa dự án không bao giờ xóa công việc bên trong.",
    showArchived: "Hiện dự án đã lưu trữ",
    newProject: "Dự án mới",
    emptyTitle: "Chưa có dự án",
    emptyBody: "Tạo dự án để nhóm công việc, ví dụ Công việc, Nhà cửa hay một khóa học.",
    create: "Tạo dự án",
    archived: "Đã lưu trữ",
    noDescription: "Không có mô tả",
    edit: (name: string) => `Sửa ${name}`,
    progress: (name: string) => `Tiến độ ${name}`,
    summary: (done: number, total: number, open: number) =>
      `Xong ${String(done)}/${String(total)} · Còn ${String(open)}`,
    overdue: (n: number) => ` · ${String(n)} quá hạn`,
    open: "Mở",
    couldNotSave: "Không lưu được dự án.",
    editProject: "Sửa dự án",
    name: "Tên",
    description: "Mô tả",
    color: "Màu",
    colorOption: (c: string) => `Màu ${c}`,
    icon: "Biểu tượng",
    iconOption: (k: string) => `Biểu tượng ${k}`,
    archive: "Lưu trữ",
    unarchive: "Bỏ lưu trữ",
    createProject: "Tạo dự án",
    confirmTitle: (name: string) => `Xóa “${name}”?`,
    confirmBody:
      "Dự án sẽ bị xóa. Các công việc KHÔNG bị xóa: chúng chuyển về Hộp thư và giữ nguyên ngày, công việc con và lịch sử.",
    deleteProject: "Xóa dự án",
    notFound: "Không tìm thấy dự án",
    maybeDeleted: "Có thể dự án đã bị xóa.",
    back: "Quay lại danh sách dự án",
    detailSummary: (done: number, total: number, percent: number) =>
      `Đã xong ${String(done)}/${String(total)} công việc · ${String(percent)}%`,
    completion: "Tiến độ dự án",
  },
  zh: {
    title: "项目",
    subtitle: "将相关任务归类。删除项目不会删除其中的任务。",
    showArchived: "显示已归档",
    newProject: "新建项目",
    emptyTitle: "还没有项目",
    emptyBody: "创建项目来归类任务，例如工作、家庭或课程。",
    create: "创建项目",
    archived: "已归档",
    noDescription: "无描述",
    edit: (name: string) => `编辑 ${name}`,
    progress: (name: string) => `${name} 进度`,
    summary: (done: number, total: number, open: number) =>
      `已完成 ${String(done)}/${String(total)} · 未完成 ${String(open)}`,
    overdue: (n: number) => ` · 逾期 ${String(n)}`,
    open: "打开",
    couldNotSave: "无法保存项目。",
    editProject: "编辑项目",
    name: "名称",
    description: "描述",
    color: "颜色",
    colorOption: (c: string) => `颜色 ${c}`,
    icon: "图标",
    iconOption: (k: string) => `图标 ${k}`,
    archive: "归档",
    unarchive: "取消归档",
    createProject: "创建项目",
    confirmTitle: (name: string) => `删除“${name}”？`,
    confirmBody:
      "项目将被删除。其中的任务不会被删除：它们会移到收件箱，日期、子任务和历史记录保持不变。",
    deleteProject: "删除项目",
    notFound: "找不到项目",
    maybeDeleted: "它可能已被删除。",
    back: "返回项目列表",
    detailSummary: (done: number, total: number, percent: number) =>
      `已完成 ${String(done)}/${String(total)} 个任务 · ${String(percent)}%`,
    completion: "项目完成度",
  },
});

export const PROJECT_COLORS = [
  "#aea7f0",
  "#c0baff",
  "#bfaab5",
  "#75c9a7",
  "#f0bd78",
  "#e98b99",
  "#8fd6bc",
  "#9cc8f0",
] as const;

export const PROJECT_ICONS: Readonly<
  Record<string, React.ComponentType<{ size?: number; className?: string }>>
> = {
  folder: Folder,
  briefcase: Briefcase,
  home: Home,
  book: BookOpen,
  heart: Heart,
  star: Star,
  rocket: Rocket,
  target: Target,
  cart: ShoppingCart,
  code: Code,
};

function ProjectIcon({
  name,
  className,
  size = 16,
}: {
  name: string;
  className?: string;
  size?: number;
}) {
  const Icon = PROJECT_ICONS[name] ?? Folder;
  return <Icon size={size} className={className} aria-hidden="true" />;
}

export function ProjectsPage() {
  const { data: projects, isPending } = useProjects(true);
  const { data: progress = [] } = useProjectProgress();
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Project | "new" | null>(null);
  const t = useMessages(messages);
  const visible = (projects ?? []).filter((p) => showArchived || !p.archived);
  const progressById = useMemo(
    () => new Map(progress.map((p) => [p.projectId, p] as const)),
    [progress],
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-6 overflow-y-auto px-8 py-7">
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        actions={
          <>
            <label className="flex items-center gap-2 text-xs text-text-secondary">
              <input
                type="checkbox"
                className="accent-[var(--primary)]"
                checked={showArchived}
                onChange={(e) => {
                  setShowArchived(e.target.checked);
                }}
              />
              {t.showArchived}
            </label>
            <Button
              variant="primary"
              onClick={() => {
                setEditing("new");
              }}
            >
              <Plus size={15} aria-hidden="true" /> {t.newProject}
            </Button>
          </>
        }
      />

      {isPending ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Folder size={20} />}
          title={t.emptyTitle}
          description={t.emptyBody}
          action={
            <Button
              variant="primary"
              onClick={() => {
                setEditing("new");
              }}
            >
              {t.create}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((p) => {
            const pr = progressById.get(p.id);
            const total = pr?.total ?? 0;
            const completed = pr?.completed ?? 0;
            const percent = total === 0 ? 0 : (completed / total) * 100;
            return (
              <div
                key={p.id}
                className={cn(
                  "glass flex flex-col gap-3 rounded-(--radius-card) p-5",
                  p.archived && "opacity-70",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <Link
                    to={`/projects/${p.id}`}
                    className="flex min-w-0 items-center gap-3 rounded-md"
                  >
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        background: `color-mix(in srgb, ${p.color} 22%, transparent)`,
                        color: p.color,
                      }}
                    >
                      <ProjectIcon name={p.icon} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-text-primary">
                        {p.name}
                      </span>
                      <span className="block truncate text-xs text-text-muted">
                        {p.archived ? t.archived : (p.description ?? t.noDescription)}
                      </span>
                    </span>
                  </Link>
                  <div className="flex shrink-0">
                    <IconButton
                      label={t.edit(p.name)}
                      onClick={() => {
                        setEditing(p);
                      }}
                    >
                      <Pencil size={14} />
                    </IconButton>
                  </div>
                </div>
                <ProgressBar value={percent} label={t.progress(p.name)} />
                <div className="flex items-center justify-between text-xs text-text-muted">
                  <span>
                    {t.summary(completed, total, pr?.open ?? 0)}
                    {pr && pr.overdue > 0 ? (
                      <span className="text-danger">{t.overdue(pr.overdue)}</span>
                    ) : null}
                  </span>
                  <Link to={`/projects/${p.id}`} className="text-primary hover:underline">
                    {t.open}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing !== null ? (
        <ProjectDialog
          project={editing === "new" ? null : editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}

export function ProjectDialog({
  project,
  onClose,
}: {
  project: Project | null;
  onClose: () => void;
}) {
  const mutations = useProjectMutations();
  const navigate = useNavigate();
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [color, setColor] = useState<string>(project?.color ?? PROJECT_COLORS[0]);
  const [icon, setIcon] = useState<string>(project?.icon ?? "folder");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isEdit = project !== null;
  const t = useMessages(messages);
  const cm = useMessages(common);

  const input: ProjectInput = {
    name,
    description: description.trim() ? description : null,
    color,
    icon,
  };

  const save = async () => {
    try {
      if (project) await mutations.update.mutateAsync({ id: project.id, input });
      else await mutations.create.mutateAsync(input);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? translateError(e.message) : t.couldNotSave);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={isEdit ? t.editProject : t.newProject}
      wide
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Field label={t.name} error={error ?? undefined}>
          <Input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
            }}
            maxLength={120}
            autoFocus
            required
            aria-invalid={error !== null}
          />
        </Field>
        <Field label={t.description}>
          <Textarea
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
            }}
            rows={2}
            maxLength={2000}
          />
        </Field>
        <fieldset className="flex flex-col gap-2">
          {/* A legend sits outside the flex gap, so it needs its own spacing. */}
          <legend className="mb-2 text-xs font-medium text-text-secondary">{t.color}</legend>
          <div className="flex flex-wrap gap-2">
            {PROJECT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={t.colorOption(c)}
                aria-pressed={color === c}
                onClick={() => {
                  setColor(c);
                }}
                className={cn(
                  "h-7 w-7 rounded-full border-2",
                  color === c ? "border-text-primary" : "border-transparent",
                )}
                style={{ background: c }}
              />
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-xs font-medium text-text-secondary">{t.icon}</legend>
          <div className="flex flex-wrap gap-2">
            {Object.keys(PROJECT_ICONS).map((key) => (
              <button
                key={key}
                type="button"
                aria-label={t.iconOption(key)}
                aria-pressed={icon === key}
                onClick={() => {
                  setIcon(key);
                }}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-lg border",
                  icon === key
                    ? "border-primary text-primary"
                    : "border-border text-text-secondary hover:text-text-primary",
                )}
              >
                <ProjectIcon name={key} />
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <div className="flex gap-2">
            {project ? (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    mutations.setArchived.mutate(
                      { id: project.id, archived: !project.archived },
                      { onSuccess: onClose },
                    );
                  }}
                >
                  {project.archived ? (
                    <ArchiveRestore size={14} aria-hidden="true" />
                  ) : (
                    <Archive size={14} aria-hidden="true" />
                  )}
                  {project.archived ? t.unarchive : t.archive}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setConfirmDelete(true);
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" /> {cm.actions.delete}
                </Button>
              </>
            ) : null}
          </div>
          <div className="flex gap-2">
            <Button onClick={onClose}>{cm.actions.cancel}</Button>
            <Button
              variant="primary"
              type="submit"
              disabled={
                name.trim().length === 0 || mutations.create.isPending || mutations.update.isPending
              }
            >
              {isEdit ? cm.actions.save : t.createProject}
            </Button>
          </div>
        </div>
      </form>

      {project ? (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={t.confirmTitle(project.name)}
          description={t.confirmBody}
          confirmLabel={t.deleteProject}
          onConfirm={() => {
            mutations.remove.mutate(project.id, {
              onSuccess: () => {
                onClose();
                void navigate("/projects");
              },
            });
          }}
        />
      ) : null}
    </Dialog>
  );
}

export function ProjectDetailPage() {
  const { projectId = "" } = useParams();
  const { projects } = useRepos();
  const {
    data: project,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["projects", "detail", projectId],
    queryFn: () => projects.get(projectId),
  });
  const { data: tasks = [] } = useTasks({ projectId });
  const [editing, setEditing] = useState(false);
  const { data: progress = [] } = useProjectProgress();
  const t = useMessages(messages);

  if (isPending)
    return (
      <div className="px-8 py-7">
        <Skeleton className="h-32" />
      </div>
    );
  if (isError || !project) {
    return (
      <div className="px-8 py-7">
        <EmptyState
          icon={<Folder size={20} />}
          title={t.notFound}
          description={t.maybeDeleted}
          action={
            <Link to="/projects" className="text-sm text-primary hover:underline">
              {t.back}
            </Link>
          }
        />
      </div>
    );
  }
  const pr = progress.find((p) => p.projectId === project.id);
  const total = pr?.total ?? tasks.length;
  const completed = pr?.completed ?? 0;
  const percent = total === 0 ? 0 : (completed / total) * 100;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-4 border-b border-border px-8 py-4">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ color: project.color }}
        >
          <ProjectIcon name={project.icon} size={18} />
        </span>
        <div className="min-w-48 flex-1">
          <p className="text-xs text-text-muted">
            {t.detailSummary(completed, total, Math.round(percent))}
          </p>
          <ProgressBar value={percent} label={t.completion} />
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditing(true);
          }}
        >
          <Pencil size={14} aria-hidden="true" /> {t.editProject}
        </Button>
      </div>
      <div className="min-h-0 flex-1">
        <TaskListPage view={{ kind: "project", projectId: project.id }} />
      </div>
      {editing ? (
        <ProjectDialog
          project={project}
          onClose={() => {
            setEditing(false);
          }}
        />
      ) : null}
    </div>
  );
}
