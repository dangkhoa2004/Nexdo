import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { cn } from "@/lib/cn";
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
 * Custom title bar: the minimize, zoom and close lights sit on the right and the
 * title is centred. The bar itself is a drag region; the lights are only rendered inside the Tauri
 * shell, where they are backed by the window API. Double-clicking the bar maximizes, as on Windows.
 *
 * Moving the window uses Tauri's data-tauri-drag-region only, not the CSS app-region: an
 * app-region area is handled by Windows itself, so the page gets no pointer events there and the
 * lights could not show their symbols on hover.
 */
export function TitleBar({ title = APP_NAME }: { title?: string }) {
  const host = isTauriHost();
  const t = useMessages(messages);
  const [maximized, setMaximized] = useState(false);
  const [focused, setFocused] = useState(true);
  const busy = useRef(false);

  useEffect(() => {
    if (!host) return;
    const lifecycle = { disposed: false, stops: [] as (() => void)[] };
    void (async () => {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      const win = getCurrentWindow();
      // Listen first, then read the state: the window usually gains focus while the app is still
      // loading, and a read made before that would leave the lights grey until the next click.
      // The lights start coloured and only turn grey on a real loss of focus.
      const stops = [
        await win.onResized(() => {
          void win.isMaximized().then(setMaximized);
        }),
        await win.onFocusChanged(({ payload }) => {
          setFocused(payload);
        }),
      ];
      setMaximized(await win.isMaximized());
      if (lifecycle.disposed) for (const stop of stops) stop();
      else lifecycle.stops = stops;
    })().catch(() => {
      // Mobile (Android) has no resizable window: these window APIs reject there. Ignore.
    });
    // Backup for a missed window event: the page itself getting focus means the window has it.
    const onPageFocus = () => {
      setFocused(true);
    };
    window.addEventListener("focus", onPageFocus);
    return () => {
      lifecycle.disposed = true;
      for (const stop of lifecycle.stops) stop();
      window.removeEventListener("focus", onPageFocus);
    };
  }, [host]);

  const animateWindow = async (kind: "minimize" | "close" | "zoom") => {
    if (!host || busy.current) return;
    busy.current = true;
    const root = document.getElementById("root");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      if (root && !reduceMotion && kind !== "zoom") {
        root.classList.add("window-exit");
        await new Promise<void>((resolve) => window.setTimeout(resolve, 180));
      }
      const win = await importWindow();
      if (kind === "minimize") await invoke("minimize_main");
      else if (kind === "close") await win.close();
      else {
        await win.toggleMaximize();
        if (root && !reduceMotion) {
          root.classList.remove("window-zoom");
          root.getBoundingClientRect();
          root.classList.add("window-zoom");
          window.setTimeout(() => root.classList.remove("window-zoom"), 240);
        }
      }
    } finally {
      root?.classList.remove("window-exit");
      busy.current = false;
    }
  };

  return (
    <header
      className="glass-bar relative flex h-10 shrink-0 items-center px-3.5"
      data-tauri-drag-region
    >
      {host ? (
        <TrafficLights
          labels={{
            close: t.close,
            minimize: t.minimize,
            zoom: maximized ? t.restore : t.maximize,
          }}
          active={focused}
          onClose={() => animateWindow("close")}
          onMinimize={() => animateWindow("minimize")}
          onZoom={() => animateWindow("zoom")}
        />
      ) : null}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 select-none"
        data-tauri-drag-region
      >
        <img src={nexdoIcon} alt="" className="h-4 w-4" draggable={false} />
        <span className="text-xs font-semibold tracking-wide text-text-secondary">{title}</span>
      </div>
    </header>
  );
}

const LIGHTS = {
  close: { color: "#ff5f57", ring: "#e0443e", glyph: "M3.5 3.5l5 5M8.5 3.5l-5 5" },
  minimize: { color: "#febc2e", ring: "#dea123", glyph: "M3 6h6" },
  zoom: { color: "#28c840", ring: "#1aab29", glyph: "" },
} as const;

/**
 * The three macOS window lights. Their symbols show while the pointer is over the group, and they
 * turn grey while the window is not focused, as on macOS.
 */
export function TrafficLights({
  labels,
  active,
  onClose,
  onMinimize,
  onZoom,
}: {
  labels: { close: string; minimize: string; zoom: string };
  active: boolean;
  onClose: () => void;
  onMinimize: () => void;
  onZoom: () => void;
}) {
  const [hover, setHover] = useState(false);
  const lights = [
    ["minimize", onMinimize],
    ["zoom", onZoom],
    ["close", onClose],
  ] as const;
  return (
    <div
      className="relative z-10 ml-auto flex items-center gap-2"
      onPointerEnter={() => {
        setHover(true);
      }}
      onPointerLeave={() => {
        setHover(false);
      }}
    >
      {lights.map(([kind, onClick]) => {
        const light = LIGHTS[kind];
        return (
          <button
            key={kind}
            type="button"
            aria-label={labels[kind]}
            title={labels[kind]}
            onClick={onClick}
            className="flex h-3 w-3 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            style={{
              background: active ? light.color : "var(--color-text-tertiary, #c8c8cc)",
              boxShadow: `inset 0 0 0 0.5px ${active ? light.ring : "rgba(0,0,0,0.12)"}`,
              opacity: active ? 1 : 0.45,
            }}
          >
            <svg
              viewBox="0 0 12 12"
              className={cn("h-2.5 w-2.5 transition-opacity", hover ? "opacity-100" : "opacity-0")}
              fill="none"
              stroke="rgba(0,0,0,0.55)"
              strokeWidth="1.3"
              strokeLinecap="round"
              aria-hidden
            >
              {kind === "zoom" ? (
                <path d="M3.4 8.6V4.6l4 4zM8.6 3.4v4l-4-4z" fill="rgba(0,0,0,0.55)" stroke="none" />
              ) : (
                <path d={light.glyph} />
              )}
            </svg>
          </button>
        );
      })}
    </div>
  );
}

// Re-exported for typing the window handle above without importing the module at the top level.
async function importWindow() {
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  return getCurrentWindow();
}
