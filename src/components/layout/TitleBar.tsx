import { Copy, Minus, Square, X } from "lucide-react";
import { useEffect, useState } from "react";
import { isTauriHost } from "@/infrastructure/tauri/platform";
import { APP_NAME } from "@/domain/profile";
import nexdoIcon from "@/assets/nexdo-icon.png";
import { defineMessages } from "@/i18n/core";
import { useMessages } from "@/i18n/react";

const messages = defineMessages({
  en: { minimize: "Minimize", maximize: "Maximize", restore: "Restore", close: "Close" },
  vi: { minimize: "Thu nhỏ", maximize: "Phóng to", restore: "Khôi phục", close: "Đóng" },
  zh: { minimize: "最小化", maximize: "最大化", restore: "还原", close: "关闭" },
});

/**
 * Custom title bar. The bar itself is a drag region; the window controls are only rendered inside
 * the Tauri shell, where they are backed by the window API (minimize, maximize, close).
 */
export function TitleBar({ title = APP_NAME }: { title?: string }) {
  const host = isTauriHost();
  const t = useMessages(messages);
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!host) return;
    const lifecycle = { disposed: false, unlisten: undefined as (() => void) | undefined };
    void (async () => {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      const win = getCurrentWindow();
      setMaximized(await win.isMaximized());
      const stop = await win.onResized(() => {
        void win.isMaximized().then(setMaximized);
      });
      if (lifecycle.disposed) stop();
      else lifecycle.unlisten = stop;
    })();
    return () => {
      lifecycle.disposed = true;
      lifecycle.unlisten?.();
    };
  }, [host]);

  const withWindow = async (
    action: (w: Awaited<ReturnType<typeof importWindow>>) => Promise<void>,
  ) => {
    if (!host) return;
    await action(await importWindow());
  };

  return (
    <header
      className="drag-region glass-bar flex h-10 shrink-0 items-center justify-between pl-4"
      data-tauri-drag-region
    >
      <div className="flex items-center gap-2 select-none" data-tauri-drag-region>
        <img
          src={nexdoIcon}
          alt=""
          className="pointer-events-none h-5 w-5"
          draggable={false}
          data-tauri-drag-region
        />
        <span
          className="text-xs font-semibold tracking-wide text-text-secondary"
          data-tauri-drag-region
        >
          {title}
        </span>
      </div>
      {host ? (
        <div className="no-drag flex h-full">
          <WindowButton label={t.minimize} onClick={() => withWindow((w) => w.minimize())}>
            <Minus size={14} />
          </WindowButton>
          <WindowButton
            label={maximized ? t.restore : t.maximize}
            onClick={() => withWindow((w) => w.toggleMaximize())}
          >
            {maximized ? <Copy size={12} /> : <Square size={11} />}
          </WindowButton>
          <WindowButton label={t.close} danger onClick={() => withWindow((w) => w.close())}>
            <X size={15} />
          </WindowButton>
        </div>
      ) : null}
    </header>
  );
}

function WindowButton({
  label,
  onClick,
  children,
  danger,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-full w-12 items-center justify-center text-text-secondary hover:text-text-primary ${
        danger ? "hover:bg-danger hover:text-on-primary" : "hover:bg-surface-hover"
      }`}
    >
      {children}
    </button>
  );
}

// Re-exported for typing the window handle above without importing the module at the top level.
async function importWindow() {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  return getCurrentWindow();
}
