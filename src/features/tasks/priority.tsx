import { Flag } from "lucide-react";
import type { TaskPriority } from "@/domain/types";
import { common } from "@/i18n/common";
import { useMessages } from "@/i18n/react";

/** One color per priority: green (low), blue (medium), orange (high), red (urgent). */
export const PRIORITY_COLORS: Readonly<Record<TaskPriority, string | null>> = {
  none: null,
  low: "#4fbf8b",
  medium: "#5b9cf0",
  high: "#f29a4a",
  urgent: "#e5566b",
};

/** A tinted pill with a flag in the priority's color (plain text for "no priority"). */
export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const c = useMessages(common);
  const color = PRIORITY_COLORS[priority];
  if (!color) {
    return (
      <span className="inline-flex items-center gap-1.5 text-text-secondary">
        <Flag size={13} aria-hidden="true" className="opacity-50" />
        {c.priority[priority]}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[13px] font-medium"
      style={{ color, background: `color-mix(in srgb, ${color} 16%, transparent)` }}
    >
      <Flag size={13} aria-hidden="true" fill="currentColor" />
      {c.priority[priority]}
    </span>
  );
}
