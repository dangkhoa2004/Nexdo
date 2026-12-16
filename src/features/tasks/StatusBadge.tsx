import { common } from "@/i18n/common";
import { useMessages } from "@/i18n/react";
import type { TaskStatus } from "@/domain/types";
import { cn } from "@/lib/cn";

/** How much of the ring is filled for each workflow stage (Todo → Done). */
const PROGRESS: Partial<Record<TaskStatus, number>> = {
  in_progress: 0.25,
  in_review: 0.5,
  testing: 0.75,
};

/** Pie wedge from 12 o'clock, clockwise, covering `fraction` of a circle centred at (8, 8). */
function wedgePath(fraction: number, r = 4): string {
  const angle = fraction * 2 * Math.PI;
  const x = 8 + r * Math.sin(angle);
  const y = 8 - r * Math.cos(angle);
  const largeArc = fraction > 0.5 ? 1 : 0;
  return `M8 8 L8 ${String(8 - r)} A${String(r)} ${String(r)} 0 ${String(largeArc)} 1 ${x.toFixed(3)} ${y.toFixed(3)} Z`;
}

export function StatusIcon({ status, size = 16 }: { status: TaskStatus; size?: number }) {
  const progress = PROGRESS[status];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="8" cy="8" r="6.4" />
      {status === "todo" ? (
        <circle cx="8" cy="8" r="4" fill="currentColor" opacity="0.22" stroke="none" />
      ) : null}
      {progress !== undefined ? (
        <path d={wedgePath(progress)} fill="currentColor" stroke="none" />
      ) : null}
      {status === "completed" ? <path d="M5.3 8.3 7.2 10.1 10.8 6.2" /> : null}
      {status === "cancelled" ? <path d="M5.6 10.4 10.4 5.6" /> : null}
    </svg>
  );
}

/** Colored status pill: icon + label, styled per status in globals.css (`.status-*`). */
export function StatusBadge({
  status,
  size = "md",
  className,
}: {
  status: TaskStatus;
  size?: "sm" | "md";
  className?: string;
}) {
  const label = useMessages(common).status[status];
  return (
    <span
      className={cn(
        "status-badge",
        `status-${status}`,
        size === "sm" && "status-badge-sm",
        className,
      )}
    >
      <StatusIcon status={status} size={size === "sm" ? 13 : 15} />
      {label}
    </span>
  );
}
