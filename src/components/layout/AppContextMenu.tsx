import { useEffect, useRef, useState } from "react";
import { ClipboardPaste, Copy, Scissors, TextSelect } from "lucide-react";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { cn } from "@/lib/cn";

const messages = defineMessages({
  en: { cut: "Cut", copy: "Copy", paste: "Paste", selectAll: "Select all", menu: "Text actions" },
  vi: {
    cut: "Cắt",
    copy: "Sao chép",
    paste: "Dán",
    selectAll: "Chọn tất cả",
    menu: "Thao tác văn bản",
  },
  zh: { cut: "剪切", copy: "复制", paste: "粘贴", selectAll: "全选", menu: "文本操作" },
});

type Editable = HTMLInputElement | HTMLTextAreaElement;

const TEXT_INPUT_TYPES = new Set([
  "text",
  "search",
  "email",
  "url",
  "tel",
  "password",
  "number",
  "",
]);

function editableFrom(target: EventTarget | null): Editable | null {
  if (target instanceof HTMLTextAreaElement) return target;
  if (target instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(target.type)) return target;
  return null;
}

function hasSelection(el: Editable): boolean {
  try {
    return el.selectionStart !== null && el.selectionStart !== el.selectionEnd;
  } catch {
    return false; // number inputs do not expose a selection
  }
}

/**
 * Replaces the browser's right-click menu (Back, Refresh, Print, Inspect…), which makes no sense
 * in a desktop app. Right-clicking a text field opens Nexdo's own menu with cut, copy, paste and
 * select all; anywhere else nothing opens. In development, Shift + right-click still shows the
 * browser menu so the inspector stays reachable.
 */
export function AppContextMenu() {
  const t = useMessages(messages);
  const [menu, setMenu] = useState<{ x: number; y: number; target: Editable } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      if (import.meta.env.DEV && e.shiftKey) return;
      e.preventDefault();
      const target = editableFrom(e.target);
      setMenu(target && !target.disabled ? { x: e.clientX, y: e.clientY, target } : null);
    };
    // Browser shortcuts that would reload, print or navigate the app's page.
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;
      const blocked =
        e.key === "F5" ||
        (ctrl && (key === "r" || key === "p" || key === "f" || key === "g" || key === "u")) ||
        (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) ||
        e.key === "BrowserBack" ||
        e.key === "BrowserForward";
      if (blocked && !import.meta.env.DEV) e.preventDefault();
      if (e.key === "Escape") setMenu(null);
    };
    const close = () => {
      setMenu(null);
    };
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", close);
    window.addEventListener("resize", close);
    document.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", close);
      window.removeEventListener("resize", close);
      document.removeEventListener("scroll", close, true);
    };
  }, []);

  // Close on any press outside the menu.
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [menu]);

  // Keep the menu inside the window.
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    if (!menu || !ref.current) {
      setPos(null);
      return;
    }
    const { width, height } = ref.current.getBoundingClientRect();
    setPos({
      left: Math.min(menu.x, window.innerWidth - width - 8),
      top: Math.min(menu.y, window.innerHeight - height - 8),
    });
  }, [menu]);

  if (!menu) return null;
  const { target } = menu;
  const selected = hasSelection(target);
  const writable = !target.readOnly;

  const run = async (action: "cut" | "copy" | "paste" | "selectAll") => {
    setMenu(null);
    target.focus();
    if (action === "selectAll") {
      target.select();
      return;
    }
    const start = target.selectionStart ?? target.value.length;
    const end = target.selectionEnd ?? start;
    // Replaces the selection and tells React (and react-hook-form) the value changed.
    const replaceSelection = (text: string) => {
      target.setRangeText(text, start, end, "end");
      target.dispatchEvent(new Event("input", { bubbles: true }));
    };
    try {
      if (action === "paste") {
        replaceSelection(await navigator.clipboard.readText());
      } else {
        await navigator.clipboard.writeText(target.value.slice(start, end));
        if (action === "cut") replaceSelection("");
      }
    } catch {
      // The clipboard refused access; Ctrl+X / Ctrl+C / Ctrl+V still work.
    }
  };

  const items: {
    action: "cut" | "copy" | "paste" | "selectAll";
    label: string;
    icon: typeof Copy;
    enabled: boolean;
  }[] = [
    { action: "cut", label: t.cut, icon: Scissors, enabled: selected && writable },
    { action: "copy", label: t.copy, icon: Copy, enabled: selected },
    { action: "paste", label: t.paste, icon: ClipboardPaste, enabled: writable },
    { action: "selectAll", label: t.selectAll, icon: TextSelect, enabled: target.value.length > 0 },
  ];

  return (
    <div
      ref={ref}
      role="menu"
      aria-label={t.menu}
      className="glass-strong fixed z-[100] flex min-w-44 flex-col gap-0.5 rounded-2xl p-1.5 animate-[nexdo-pop-in_140ms_var(--ease-out)]"
      style={{
        left: pos?.left ?? menu.x,
        top: pos?.top ?? menu.y,
        visibility: pos ? "visible" : "hidden",
      }}
    >
      {items.map(({ action, label, icon: Icon, enabled }) => (
        <button
          key={action}
          type="button"
          role="menuitem"
          disabled={!enabled}
          // Keep focus (and the selection) in the field until the action runs.
          onMouseDown={(e) => {
            e.preventDefault();
          }}
          onClick={() => {
            void run(action);
          }}
          className={cn(
            "flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-sm text-text-primary transition-colors duration-100",
            "hover:bg-surface-hover disabled:cursor-default disabled:text-text-muted disabled:hover:bg-transparent",
          )}
        >
          <Icon size={15} aria-hidden="true" className="shrink-0 text-text-secondary" />
          {label}
        </button>
      ))}
    </div>
  );
}
