import { isDateOnly } from "./calendar-date";
import { TaskValidationError } from "./task-rules";
import {
  DETAIL_KINDS,
  DETAIL_STATUSES,
  TRACKED_DETAIL_KINDS,
  type DetailKind,
  type DetailStatus,
  type TaskDetail,
} from "./types";

export const MAX_DETAIL_TITLE_LENGTH = 200;
export const MAX_DETAIL_CONTENT_LENGTH = 5000;
/** Largest file that can be attached to a task. */
export const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024;

export interface DetailInput {
  kind: DetailKind;
  title: string;
  content: string | null;
  dueDate: string | null;
  status: DetailStatus;
}

export function isTrackedKind(kind: DetailKind): boolean {
  return TRACKED_DETAIL_KINDS.includes(kind);
}

/**
 * Checks a detail and normalises it: trimmed text, empty content as null, and no deadline or
 * progress on kinds that do not track them.
 */
export function validateDetailInput(input: DetailInput): DetailInput {
  const issues: Record<string, string> = {};
  const title = input.title.trim();
  const content = input.content?.trim() ?? "";
  if (!DETAIL_KINDS.includes(input.kind)) issues["kind"] = "Choose a kind of detail.";
  if (!title) issues["title"] = "Enter a title for the detail.";
  else if (title.length > MAX_DETAIL_TITLE_LENGTH)
    issues["title"] = "The detail title is too long (max 200 characters).";
  if (content.length > MAX_DETAIL_CONTENT_LENGTH)
    issues["content"] = "The detail text is too long (max 5000 characters).";
  if (input.dueDate !== null && !isDateOnly(input.dueDate))
    issues["dueDate"] = "Enter a valid date (YYYY-MM-DD).";
  if (!DETAIL_STATUSES.includes(input.status)) issues["status"] = "Choose a status.";
  if (Object.keys(issues).length > 0)
    throw new TaskValidationError("The detail is not valid.", issues);

  const tracked = isTrackedKind(input.kind);
  return {
    kind: input.kind,
    title,
    content: content || null,
    dueDate: tracked ? input.dueDate : null,
    status: tracked ? input.status : "todo",
  };
}

/** An assignment or exam whose deadline has passed and that is not done. */
export function isDetailOverdue(
  detail: Pick<TaskDetail, "kind" | "dueDate" | "status">,
  today: string,
) {
  return (
    isTrackedKind(detail.kind) &&
    detail.status !== "done" &&
    detail.dueDate !== null &&
    detail.dueDate < today
  );
}

/**
 * Name of the stored copy of an attachment: its id plus the original extension (lower case, letters
 * and digits only), so Windows can still open it with the right program.
 */
export function attachmentFileName(id: string, originalName: string): string {
  const dot = originalName.lastIndexOf(".");
  const ext = dot > 0 ? originalName.slice(dot + 1).toLowerCase() : "";
  return /^[a-z0-9]{1,10}$/.test(ext) ? `${id}.${ext}` : id;
}

export type ParsedLink = { kind: "web"; target: string } | { kind: "path"; target: string };

/**
 * Reads what was typed or pasted as a link: a web address (http or https) or a full Windows path
 * such as D:\Docs\file.pdf or \\server\share\folder. Quotes from "Copy as path" are removed.
 */
export function parseLink(text: string): ParsedLink | null {
  const clean = text
    .trim()
    .replace(/^"(.*)"$/, "$1")
    .trim();
  if (!clean || clean.length > 2000 || /[\r\n"<>|]/.test(clean.replace(/^[a-zA-Z]:/, ""))) {
    return null;
  }
  if (/^https?:\/\/[^\s]+$/i.test(clean)) {
    try {
      new URL(clean);
      return { kind: "web", target: clean };
    } catch {
      return null;
    }
  }
  if (/^[a-zA-Z]:[\\/]/.test(clean) || /^\\\\[^\\]+\\[^\\]+/.test(clean)) {
    return { kind: "path", target: clean.replace(/\//g, "\\") };
  }
  return null;
}

/** A short name for a link: the site for a web address, the last part of a path. */
export function linkDisplayName(link: ParsedLink): string {
  if (link.kind === "web") {
    const url = new URL(link.target);
    const page = url.pathname.split("/").filter(Boolean).pop();
    return page ? `${url.hostname} · ${decodeURIComponent(page)}` : url.hostname;
  }
  const parts = link.target.split("\\").filter(Boolean);
  return parts[parts.length - 1] ?? link.target;
}

export function isImageAttachment(mime: string): boolean {
  return /^image\/(png|jpe?g|gif|webp|bmp|avif)$/.test(mime);
}
