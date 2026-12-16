import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  Checkbox as CheckboxPrimitive,
  Dialog as DialogPrimitive,
  Select as SelectPrimitive,
  Switch as SwitchPrimitive,
  Tooltip as TooltipPrimitive,
} from "radix-ui";
import { Check, ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { common } from "@/i18n/common";
import { useMessages } from "@/i18n/react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "icon";
}) {
  return (
    <button
      type={type}
      className={cn("btn", `btn-${size}`, `btn-${variant}`, className)}
      {...props}
    />
  );
}

export function IconButton({
  label,
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-label={label}
        className={cn("btn btn-ghost btn-icon shrink-0", className)}
        {...props}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn("control", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn("control min-h-20 resize-y", className)} {...props} />;
}

// ---- Select ------------------------------------------------------------------------------

interface SelectOption {
  value: string;
  label: ReactNode;
  disabled: boolean;
}

/** Radix Select reserves "" for "no value", so an empty option value is mapped to this token. */
const EMPTY_VALUE = "__nexdo_empty__";
const toRadixValue = (v: string) => (v === "" ? EMPTY_VALUE : v);
const fromRadixValue = (v: string) => (v === EMPTY_VALUE ? "" : v);

const nativeSelectValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");

function collectOptions(children: ReactNode): SelectOption[] {
  const out: SelectOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<{ children?: ReactNode; value?: unknown; disabled?: boolean }>(child))
      return;
    if (child.type === Fragment) {
      out.push(...collectOptions(child.props.children));
      return;
    }
    if (child.type !== "option") return;
    const { value, children: label, disabled } = child.props;
    out.push({
      value: typeof value === "string" || typeof value === "number" ? String(value) : "",
      label,
      disabled: disabled === true,
    });
  });
  return out;
}

/**
 * Styled dropdown with the same API as a native `<select>`: `<option>` children, `value` /
 * `defaultValue` / `onChange`, and react-hook-form's `register()` (name, ref, onChange, onBlur).
 *
 * A visually hidden native select stays the source of truth, so forms and handlers keep working
 * unchanged; the visible part is a Radix Select. Picking an item writes the native value and
 * dispatches a real `change` event. The trigger re-reads the native value on every render, which
 * covers React's controlled `value` and react-hook-form's `reset()`. A react-hook-form
 * `setValue()` does not re-render by itself: watch that field so the form re-renders.
 *
 * `renderItem` customizes how an option is drawn in the list and in the trigger.
 */
export function Select({
  className,
  children,
  renderItem,
  ref,
  id,
  disabled,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  ...nativeProps
}: ComponentProps<"select"> & {
  renderItem?: (value: string, label: ReactNode) => ReactNode;
}) {
  const options = collectOptions(children);
  const nativeRef = useRef<HTMLSelectElement | null>(null);
  const initial = nativeProps.value ?? nativeProps.defaultValue ?? options[0]?.value ?? "";
  const [current, setCurrent] = useState<string>(
    typeof initial === "string" || typeof initial === "number" ? String(initial) : "",
  );

  // Mirror React-controlled values and form resets, which re-render this component.
  useLayoutEffect(() => {
    const v = nativeRef.current?.value;
    if (v !== undefined && v !== current) setCurrent(v);
  });

  const setRefs = useCallback(
    (el: HTMLSelectElement | null) => {
      nativeRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );

  const commit = (value: string) => {
    setCurrent(value);
    const el = nativeRef.current;
    if (!el || !nativeSelectValue?.set) return;
    nativeSelectValue.set.call(el, value);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  };

  return (
    <SelectPrimitive.Root
      value={toRadixValue(current)}
      onValueChange={(v) => {
        commit(fromRadixValue(v));
      }}
      disabled={disabled ?? false}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        className={cn("control group flex items-center justify-between gap-2 text-left", className)}
      >
        <span className="min-w-0 flex-1 truncate">
          <SelectPrimitive.Value />
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className="shrink-0 text-text-muted transition-transform duration-200 group-data-[state=open]:rotate-180"
          />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <select
        {...nativeProps}
        ref={setRefs}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      >
        {children}
      </select>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="select-content max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width)"
        >
          <SelectPrimitive.Viewport className="scrollbar-none p-1">
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={toRadixValue(o.value)}
                disabled={o.disabled}
                className="select-item"
              >
                <SelectPrimitive.ItemText>
                  {renderItem ? renderItem(o.value, o.label) : o.label}
                </SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-2.5 inline-flex">
                  <Check size={14} aria-hidden="true" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

// ---- Segmented control -------------------------------------------------------------------

/** A row of mutually exclusive buttons with a highlight that slides to the selected one. */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  stretch = false,
  className,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Fill the available width and split it evenly between the options. */
  stretch?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  // Measure the selected button after layout; runs every render so resizes and label changes
  // keep the highlight aligned. State only changes when the geometry does.
  useLayoutEffect(() => {
    const buttons = containerRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [];
    const selected = [...buttons].find((b) => b.dataset.value === value);
    const next = selected ? { left: selected.offsetLeft, width: selected.offsetWidth } : null;
    setPill((prev) => (prev?.left === next?.left && prev?.width === next?.width ? prev : next));
  });

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={label}
      className={cn(
        "glass-chip relative flex shrink-0 gap-0.5 rounded-full p-0.5",
        stretch && "w-full",
        className,
      )}
    >
      {pill ? (
        <span
          aria-hidden="true"
          className="glass-pill absolute top-0.5 bottom-0.5 rounded-full transition-[left,width] duration-300 ease-(--ease-out)"
          style={{ left: pill.left, width: pill.width }}
        />
      ) : null}
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          data-value={o.value}
          aria-pressed={value === o.value}
          disabled={disabled}
          onClick={() => {
            onChange(o.value);
          }}
          className={cn(
            "relative z-10 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50",
            stretch && "flex flex-auto items-center justify-center whitespace-nowrap",
            value === o.value ? "text-text-primary" : "text-text-secondary hover:text-text-primary",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---- Switch ------------------------------------------------------------------------------

export function Switch({
  checked,
  onCheckedChange,
  label,
  disabled,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <SwitchPrimitive.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={label}
      disabled={disabled ?? false}
      className="switch"
    >
      <SwitchPrimitive.Thumb className="switch-thumb" />
    </SwitchPrimitive.Root>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-xs font-medium text-text-secondary">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      ) : hint ? (
        <span className="text-xs text-text-muted">{hint}</span>
      ) : null}
    </label>
  );
}

export function Card({
  className,
  children,
  ...props
}: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("glass rounded-(--radius-card) card-pad", className)} {...props}>
      {children}
    </div>
  );
}

export function Checkbox({
  checked,
  onCheckedChange,
  label,
  disabled,
  round = false,
}: {
  /** A circle instead of a square: used for "mark as done", like a to-do app. */
  round?: boolean;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <CheckboxPrimitive.Root
      aria-label={label}
      checked={checked}
      disabled={disabled}
      onCheckedChange={(v) => {
        onCheckedChange(v === true);
      }}
      className={cn(
        "glass-chip flex h-[18px] w-[18px] border-[1.5px]! border-[color-mix(in_srgb,var(--text-secondary)_55%,transparent)]! shrink-0 cursor-pointer items-center justify-center",
        round ? "rounded-full" : "rounded-[6px]",
        "transition-[background-color,border-color,transform] duration-150 active:scale-90",
        "hover:border-primary! data-[state=checked]:border-primary! data-[state=checked]:bg-primary",
        "disabled:opacity-50",
      )}
    >
      <CheckboxPrimitive.Indicator className="text-on-primary animate-[nexdo-zoom-in_160ms_var(--ease-out)]">
        <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
          <path
            d="M2 6.5 4.8 9 10 3"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export function Tooltip({ content, children }: { content: string; children: ReactNode }) {
  return (
    <TooltipPrimitive.Root delayDuration={400}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={6}
          className="tooltip-content glass-strong z-50 rounded-lg px-2 py-1 text-xs text-text-primary"
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export function TooltipProvider({ children }: { children: ReactNode }) {
  return <TooltipPrimitive.Provider>{children}</TooltipPrimitive.Provider>;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const t = useMessages(common);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="dialog-overlay fixed inset-0 z-40 bg-black/35 backdrop-blur-[6px]" />
        <DialogPrimitive.Content
          className={cn(
            "fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[calc(100vw-48px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto",
            // Forms in dialogs scroll with the wheel or keyboard but show no scrollbar.
            "dialog-content glass-strong scrollbar-none rounded-(--radius-card) p-6",
            wide ? "max-w-2xl" : "max-w-md",
          )}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <DialogPrimitive.Title className="text-base font-semibold text-text-primary">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-sm text-text-secondary">
                  {description}
                </DialogPrimitive.Description>
              ) : null}
            </div>
            <DialogPrimitive.Close asChild>
              <IconButton label={t.actions.close}>
                <X size={16} />
              </IconButton>
            </DialogPrimitive.Close>
          </div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
}) {
  const t = useMessages(common);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description={description}>
      <div className="flex justify-end gap-2">
        <Button
          onClick={() => {
            onOpenChange(false);
          }}
        >
          {t.actions.cancel}
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            onConfirm();
            onOpenChange(false);
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}

export function Badge({
  children,
  className,
  color,
}: {
  children: ReactNode;
  className?: string;
  color?: string;
}) {
  return (
    <span
      className={cn(
        "glass-chip inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs text-text-secondary",
        className,
      )}
    >
      {color ? (
        <span className="h-2 w-2 rounded-full" style={{ background: color }} aria-hidden="true" />
      ) : null}
      {children}
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated"
    >
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-300"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton h-4 w-full", className)} aria-hidden="true" />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <div className="glass flex h-12 w-12 items-center justify-center rounded-2xl text-primary">
        {icon}
      </div>
      <div>
        <p className="text-sm font-semibold text-text-primary">{title}</p>
        <p className="mt-1 max-w-sm text-sm text-text-secondary">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-text-secondary">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </header>
  );
}
