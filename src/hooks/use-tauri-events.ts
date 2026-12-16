import { useEffect, useRef } from "react";
import { isTauriHost } from "@/infrastructure/tauri/platform";

interface TauriEventHandlers {
  onQuickAdd: () => void;
}

/**
 * Subscribes to backend events emitted by the Rust shell (global shortcut, tray menu).
 * Listeners are removed on unmount so no subscription leaks.
 */
export function useTauriEvents(handlers: TauriEventHandlers): void {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (!isTauriHost()) return;
    let unlisten: (() => void) | undefined;
    let disposed = false;
    void import("@tauri-apps/api/event").then(async ({ listen }) => {
      const stop = await listen("quick-add", () => {
        ref.current.onQuickAdd();
      });
      if (disposed) stop();
      else unlisten = stop;
    });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);
}
