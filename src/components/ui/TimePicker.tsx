import { useState } from "react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { Clock } from "lucide-react";
import { cn } from "@/lib/cn";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";

const messages = defineMessages({
  en: { open: "Choose a time", hour: "Hour", minute: "Minute", now: "Now" },
  vi: { open: "Chọn giờ", hour: "Giờ", minute: "Phút", now: "Bây giờ" },
  zh: { open: "选择时间", hour: "时", minute: "分", now: "现在" },
});

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Reads what was typed into a 24-hour "HH:mm" time, or null when it is not a time.
 * Accepts "7", "07", "730", "0730", "7:30", "07:30" and "7.30".
 */
export function parseTime(text: string): string | null {
  const clean = text.trim().replace(/[.h]/g, ":");
  if (!clean) return null;
  let hour: number;
  let minute: number;
  const parts = /^(\d{1,2}):(\d{1,2})$/.exec(clean);
  if (parts) {
    hour = Number(parts[1]);
    minute = Number(parts[2]);
  } else if (/^\d{1,4}$/.test(clean)) {
    hour = Number(clean.length <= 2 ? clean : clean.slice(0, clean.length - 2));
    minute = clean.length <= 2 ? 0 : Number(clean.slice(-2));
  } else {
    return null;
  }
  if (hour > 23 || minute > 59) return null;
  return `${pad(hour)}:${pad(minute)}`;
}

/**
 * A 24-hour time field. The time can be typed ("1930", "19:30") or picked from a glass panel:
 * pick the hour, then the minute (5-minute steps; typing gives any minute).
 */
export function TimePicker({
  value,
  onChange,
  label,
  invalid = false,
}: {
  /** "HH:mm" or "" for no time. */
  value: string;
  onChange: (value: string) => void;
  label: string;
  invalid?: boolean;
}) {
  const t = useMessages(messages);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [hourText = "", minuteText = ""] = value.split(":");
  const hour = value ? Number(hourText) : null;
  const minute = value ? Number(minuteText) : null;

  const commitDraft = () => {
    if (draft === null) return;
    const parsed = parseTime(draft);
    if (parsed !== null) onChange(parsed);
    else if (draft.trim() === "") onChange("");
    setDraft(null);
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Anchor asChild>
        <div
          className={cn(
            "control flex items-center gap-1 py-0! pr-1! focus-within:border-primary",
            invalid && "border-danger!",
          )}
        >
          <input
            aria-label={label}
            aria-invalid={invalid}
            inputMode="numeric"
            placeholder="--:--"
            maxLength={5}
            value={draft ?? value}
            onChange={(e) => {
              setDraft(e.target.value);
            }}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitDraft();
              }
              if (e.key === "ArrowDown" && e.altKey) setOpen(true);
            }}
            className="h-[34px] min-w-0 flex-1 bg-transparent font-medium tabular-nums tracking-wide text-text-primary outline-none placeholder:text-text-muted"
          />
          <PopoverPrimitive.Trigger
            type="button"
            aria-label={t.open}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary data-[state=open]:text-primary"
          >
            <Clock size={15} aria-hidden="true" />
          </PopoverPrimitive.Trigger>
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="glass-strong z-50 w-[300px] rounded-[20px] p-3 animate-[nexdo-pop-in_160ms_var(--ease-out)]"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
          }}
        >
          <div className="mb-3 flex items-center justify-between px-1">
            <span className="text-2xl font-semibold tabular-nums tracking-wide text-text-primary">
              {hour === null ? "--" : pad(hour)}
              <span className="text-text-muted">:</span>
              {minute === null ? "--" : pad(minute)}
            </span>
            <button
              type="button"
              className="rounded-full px-3 py-1 text-xs font-medium text-primary transition-colors hover:bg-surface-hover"
              onClick={() => {
                const now = new Date();
                onChange(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
                setOpen(false);
              }}
            >
              {t.now}
            </button>
          </div>

          <p className="mb-1.5 px-1 text-[11px] font-medium uppercase tracking-wider text-text-muted">
            {t.hour}
          </p>
          <div role="group" aria-label={t.hour} className="grid grid-cols-6 gap-1">
            {HOURS.map((h) => (
              <Cell
                key={h}
                selected={h === hour}
                onClick={() => {
                  onChange(`${pad(h)}:${pad(minute ?? 0)}`);
                }}
              >
                {pad(h)}
              </Cell>
            ))}
          </div>

          <p className="mb-1.5 mt-3 px-1 text-[11px] font-medium uppercase tracking-wider text-text-muted">
            {t.minute}
          </p>
          <div role="group" aria-label={t.minute} className="grid grid-cols-6 gap-1">
            {MINUTES.map((m) => (
              <Cell
                key={m}
                selected={m === minute}
                onClick={() => {
                  onChange(`${pad(hour ?? 9)}:${pad(m)}`);
                  setOpen(false);
                }}
              >
                {`:${pad(m)}`}
              </Cell>
            ))}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

function Cell({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "h-8 rounded-xl border text-[13px] tabular-nums transition-[background-color,border-color,color,box-shadow] duration-150",
        selected
          ? "glass-chip-active font-semibold text-text-primary"
          : "border-transparent text-text-secondary hover:bg-surface-hover hover:text-text-primary",
      )}
    >
      {children}
    </button>
  );
}
