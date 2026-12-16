import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  ExternalLink,
  File,
  FileArchive,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Globe,
  ImageIcon,
  Link2,
  Paperclip,
  Presentation,
  Trash2,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button, Dialog, IconButton, Input } from "@/components/ui/primitives";
import { isImageAttachment } from "@/domain/task-details";
import { TaskValidationError } from "@/domain/task-rules";
import type { Attachment } from "@/domain/types";
import { useAttachmentMutations, useAttachments } from "@/hooks/data";
import { attachmentFiles } from "@/infrastructure/tauri/attachment-files";
import { translateError } from "@/i18n/common";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { cn } from "@/lib/cn";

const messages = defineMessages({
  en: {
    heading: "Attachments",
    add: "Add files",
    drop: "Drop images or documents here, or click to choose",
    dropHere: "Drop to attach",
    limit: "Up to 50 MB per file",
    open: "Open",
    openWith: (name: string) => `Open ${name}`,
    preview: (name: string) => `Preview ${name}`,
    remove: (name: string) => `Remove ${name}`,
    removeShort: "Remove",
    uploading: "Attaching…",
    addLink: "Add link",
    linkLabel: "Web address or path",
    linkPlaceholder: "https://… or D:\\Documents\\file.pdf",
    linkName: "Name (optional)",
    linkHint: "A path is linked, not copied: the file stays where it is.",
    save: "Add",
    cancel: "Cancel",
    showInFolder: (name: string) => `Show ${name} in folder`,
    webLink: "Web link",
    pathLink: "Linked from this computer",
  },
  vi: {
    heading: "Tài liệu đính kèm",
    add: "Thêm tệp",
    drop: "Kéo thả hình ảnh hoặc tài liệu vào đây, hoặc bấm để chọn",
    dropHere: "Thả để đính kèm",
    limit: "Tối đa 50 MB mỗi tệp",
    open: "Mở",
    openWith: (name: string) => `Mở ${name}`,
    preview: (name: string) => `Xem ${name}`,
    remove: (name: string) => `Gỡ ${name}`,
    removeShort: "Gỡ tệp",
    uploading: "Đang đính kèm…",
    addLink: "Thêm đường dẫn",
    linkLabel: "Địa chỉ web hoặc đường dẫn",
    linkPlaceholder: "https://… hoặc D:\\Tài liệu\\file.pdf",
    linkName: "Tên hiển thị (không bắt buộc)",
    linkHint: "Đường dẫn chỉ được liên kết, không sao chép: tệp vẫn nằm nguyên chỗ cũ.",
    save: "Thêm",
    cancel: "Hủy",
    showInFolder: (name: string) => `Mở thư mục chứa ${name}`,
    webLink: "Liên kết web",
    pathLink: "Liên kết trên máy này",
  },
  zh: {
    heading: "附件",
    add: "添加文件",
    drop: "将图片或文档拖放到此处，或点击选择",
    dropHere: "松开以添加附件",
    limit: "每个文件最大 50 MB",
    open: "打开",
    openWith: (name: string) => `打开 ${name}`,
    preview: (name: string) => `预览 ${name}`,
    remove: (name: string) => `移除 ${name}`,
    removeShort: "移除",
    uploading: "正在添加…",
    addLink: "添加链接",
    linkLabel: "网址或路径",
    linkPlaceholder: "https://… 或 D:\\文档\\file.pdf",
    linkName: "名称（可选）",
    linkHint: "路径只会被链接而不会被复制：文件保留在原处。",
    save: "添加",
    cancel: "取消",
    showInFolder: (name: string) => `在文件夹中显示 ${name}`,
    webLink: "网页链接",
    pathLink: "本机上的链接",
  },
});

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function fileIcon(a: Attachment): LucideIcon {
  if (a.link)
    return a.mime === "text/uri-list"
      ? Globe
      : a.link.endsWith("\\") || !a.link.includes(".")
        ? FolderOpen
        : Link2;
  const ext = a.name.split(".").pop()?.toLowerCase() ?? "";
  if (["pdf", "doc", "docx", "txt", "md", "rtf", "odt"].includes(ext)) return FileText;
  if (["xls", "xlsx", "csv", "ods"].includes(ext)) return FileSpreadsheet;
  if (["ppt", "pptx", "odp", "key"].includes(ext)) return Presentation;
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return FileArchive;
  if (a.mime.startsWith("image/")) return ImageIcon;
  return File;
}

/** Shows a stored image, loaded from the attachments folder. */
function useImageUrl(file: string): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    attachmentFiles
      .read(file)
      .then((bytes) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(new Blob([bytes as BlobPart]));
        setUrl(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file]);
  return url;
}

/** The "Attachments" section of the details panel: images as thumbnails, other files as rows. */
export function AttachmentsSection({ taskId }: { taskId: string }) {
  const t = useMessages(messages);
  const { data: attachments = [] } = useAttachments(taskId);
  const mutations = useAttachmentMutations(taskId);
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [previewing, setPreviewing] = useState<Attachment | null>(null);
  const images = attachments.filter((a) => isImageAttachment(a.mime));
  const files = attachments.filter((a) => !isImageAttachment(a.mime));
  const [linking, setLinking] = useState(false);
  const failure =
    mutations.add.error ??
    mutations.addLink.error ??
    mutations.open.error ??
    mutations.reveal.error ??
    mutations.remove.error;
  // Commands reject with plain strings, other failures with Error objects.
  const error: string | null = !failure
    ? null
    : typeof failure === "string"
      ? failure
      : failure instanceof TaskValidationError
        ? (Object.values(failure.issues)[0] ?? failure.message)
        : failure.message;

  const addFiles = (list: FileList | null) => {
    if (list && list.length > 0) mutations.add.mutate([...list]);
  };
  const hasFiles = (e: DragEvent) =>
    e.dataTransfer.types.includes("Files") || e.dataTransfer.types.includes("text/uri-list");

  return (
    <section
      aria-labelledby="attachments-heading"
      className="relative mt-8 flex flex-col gap-3"
      onDragEnter={(e) => {
        if (hasFiles(e)) setDragging(true);
      }}
      onDragOver={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
        else {
          // A link dragged from a browser.
          const url = e.dataTransfer.getData("text/uri-list").split("\n")[0]?.trim();
          if (url) mutations.addLink.mutate({ text: url, name: null });
        }
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <h3
          id="attachments-heading"
          className="text-sm font-semibold whitespace-nowrap text-text-primary"
        >
          {t.heading}
          {attachments.length > 0 ? (
            <span className="ml-1.5 font-normal text-text-muted">{attachments.length}</span>
          ) : null}
        </h3>
        <div className="flex items-center gap-0.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setLinking(true);
            }}
          >
            <Link2 size={14} aria-hidden="true" />
            {t.addLink}
          </Button>
          {attachments.length > 0 ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => input.current?.click()}
              disabled={mutations.add.isPending}
            >
              <Paperclip size={14} aria-hidden="true" />
              {mutations.add.isPending ? t.uploading : t.add}
            </Button>
          ) : null}
        </div>
      </div>

      <input
        ref={input}
        type="file"
        multiple
        hidden
        aria-label={t.add}
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {linking ? (
        <LinkForm
          pending={mutations.addLink.isPending}
          onCancel={() => {
            setLinking(false);
            mutations.addLink.reset();
          }}
          onSave={(text, name) => {
            mutations.addLink.mutate(
              { text, name },
              {
                onSuccess: () => {
                  setLinking(false);
                },
              },
            );
          }}
        />
      ) : null}

      {attachments.length === 0 && !linking ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={mutations.add.isPending}
          className="glass-chip flex flex-col items-center gap-1.5 rounded-2xl border-dashed! px-4 py-5 text-center transition-colors hover:text-text-primary"
        >
          <Upload size={18} className="text-primary" aria-hidden="true" />
          <span className="text-xs text-text-secondary">
            {mutations.add.isPending ? t.uploading : t.drop}
          </span>
          <span className="text-[11px] text-text-muted">{t.limit}</span>
        </button>
      ) : null}

      {images.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2" aria-label={t.heading}>
          {images.map((a) => (
            <ImageTile
              key={a.id}
              attachment={a}
              onPreview={() => {
                setPreviewing(a);
              }}
              onRemove={() => {
                mutations.remove.mutate(a.id);
              }}
            />
          ))}
        </ul>
      ) : null}

      {files.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {files.map((a) => {
            const Icon = fileIcon(a);
            return (
              <li
                key={a.id}
                className="glass-chip group flex items-center gap-2.5 rounded-xl py-1.5 pr-1.5 pl-2.5 animate-[nexdo-fade-in_200ms_var(--ease-out)]"
              >
                <Icon size={18} className="shrink-0 text-primary" aria-hidden="true" />
                <button
                  type="button"
                  className="flex min-w-0 flex-1 flex-col text-left"
                  aria-label={t.openWith(a.name)}
                  title={a.link ?? a.name}
                  onClick={() => {
                    mutations.open.mutate(a);
                  }}
                >
                  <span className="truncate text-[13px] text-text-primary hover:underline">
                    {a.name}
                  </span>
                  <span className="truncate text-[11px] text-text-muted select-text">
                    {a.link ?? formatBytes(a.size)}
                  </span>
                </button>
                {a.mime !== "text/uri-list" ? (
                  <IconButton
                    label={t.showInFolder(a.name)}
                    className="h-7 w-7"
                    onClick={() => {
                      mutations.reveal.mutate(a);
                    }}
                  >
                    <FolderOpen size={13} />
                  </IconButton>
                ) : null}
                <IconButton
                  label={t.openWith(a.name)}
                  className="h-7 w-7"
                  onClick={() => {
                    mutations.open.mutate(a);
                  }}
                >
                  <ExternalLink size={13} />
                </IconButton>
                <IconButton
                  label={t.remove(a.name)}
                  className="h-7 w-7"
                  onClick={() => {
                    mutations.remove.mutate(a.id);
                  }}
                >
                  <X size={13} />
                </IconButton>
              </li>
            );
          })}
        </ul>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-danger">
          {translateError(error)}
        </p>
      ) : null}

      {dragging ? (
        <div className="pointer-events-none absolute -inset-2 z-10 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-(--surface) backdrop-blur-sm animate-[nexdo-fade-in_120ms_ease-out]">
          <span className="flex items-center gap-2 text-sm font-medium text-primary">
            <Upload size={16} aria-hidden="true" />
            {t.dropHere}
          </span>
        </div>
      ) : null}

      {previewing ? (
        <ImagePreview
          attachment={previewing}
          onClose={() => {
            setPreviewing(null);
          }}
          onOpen={() => {
            mutations.open.mutate(previewing);
          }}
          onRemove={() => {
            mutations.remove.mutate(previewing.id);
            setPreviewing(null);
          }}
        />
      ) : null}
    </section>
  );
}

function ImageTile({
  attachment,
  onPreview,
  onRemove,
}: {
  attachment: Attachment;
  onPreview: () => void;
  onRemove: () => void;
}) {
  const t = useMessages(messages);
  const url = useImageUrl(attachment.file);
  return (
    <li className="group relative aspect-square animate-[nexdo-pop-in_200ms_var(--ease-out)]">
      <button
        type="button"
        onClick={onPreview}
        aria-label={t.preview(attachment.name)}
        title={attachment.name}
        className="glass-chip h-full w-full overflow-hidden rounded-xl"
      >
        {url ? (
          <img
            src={url}
            alt=""
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <ImageIcon size={18} className="mx-auto text-text-muted" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t.remove(attachment.name)}
        className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
      >
        <X size={12} aria-hidden="true" />
      </button>
    </li>
  );
}

function ImagePreview({
  attachment,
  onClose,
  onOpen,
  onRemove,
}: {
  attachment: Attachment;
  onClose: () => void;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const t = useMessages(messages);
  const url = useImageUrl(attachment.file);
  return (
    <Dialog
      open
      wide
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={attachment.name}
      description={formatBytes(attachment.size)}
    >
      <div className="flex flex-col gap-4">
        <div className="flex max-h-[60vh] items-center justify-center overflow-hidden rounded-2xl bg-black/20">
          {url ? (
            <img src={url} alt={attachment.name} className="max-h-[60vh] w-auto object-contain" />
          ) : null}
        </div>
        <div className={cn("flex justify-end gap-2")}>
          <Button variant="danger" onClick={onRemove}>
            <Trash2 size={14} aria-hidden="true" />
            {t.removeShort}
          </Button>
          <Button variant="secondary" onClick={onOpen}>
            <ExternalLink size={14} aria-hidden="true" />
            {t.open}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

function LinkForm({
  pending,
  onSave,
  onCancel,
}: {
  pending: boolean;
  onSave: (text: string, name: string | null) => void;
  onCancel: () => void;
}) {
  const t = useMessages(messages);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  return (
    <form
      className="glass-chip flex flex-col gap-2.5 rounded-2xl p-3 animate-[nexdo-pop-in_180ms_var(--ease-out)]"
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (text.trim()) onSave(text, name.trim() || null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-text-secondary">{t.linkLabel}</span>
        <Input
          autoFocus
          value={text}
          maxLength={2000}
          placeholder={t.linkPlaceholder}
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-text-secondary">{t.linkName}</span>
        <Input
          value={name}
          maxLength={255}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
      </label>
      <p className="text-[11px] text-text-muted">{t.linkHint}</p>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel}>
          {t.cancel}
        </Button>
        <Button size="sm" variant="primary" type="submit" disabled={pending || !text.trim()}>
          {t.save}
        </Button>
      </div>
    </form>
  );
}
