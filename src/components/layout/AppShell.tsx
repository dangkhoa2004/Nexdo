import { Suspense, useEffect, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { TitleBar } from "./TitleBar";
import { Sidebar } from "./Sidebar";
import { useUiStore } from "@/stores/ui-store";
import { useSettings } from "@/hooks/use-settings";
import { DEFAULT_SETTINGS, START_PAGES } from "@/domain/types";
import { windowTitle } from "@/domain/profile";
import { useProfile } from "@/hooks/use-profile";
import { CommandPalette } from "@/features/planning/CommandPalette";
import { Snowfall } from "./Snowfall";
import { ChristmasDecor } from "./ChristmasDecor";

let startPageApplied = false;

/** Frame shared by every page: title bar, sidebar and the routed content. */
export function AppShell() {
  const [commandsOpen, setCommandsOpen] = useState(false);
  const openQuickAdd = useUiStore((s) => s.openQuickAdd);
  const navigate = useNavigate();
  const location = useLocation();
  const { data: settings } = useSettings();
  const { data: profile } = useProfile();

  // Honour "default startup page" once per launch, and only when the app opens at "/".
  useEffect(() => {
    if (startPageApplied || !settings) return;
    startPageApplied = true;
    if (
      location.pathname === "/" &&
      START_PAGES.includes(settings.startPage) &&
      settings.startPage !== "/"
    ) {
      void navigate(settings.startPage, { replace: true });
    }
  }, [settings, location.pathname, navigate]);

  // Ctrl+N opens Quick Add while the app has focus (the global Ctrl+Alt+N works everywhere).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === "n" &&
        !typing
      ) {
        e.preventDefault();
        openQuickAdd();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [openQuickAdd]);

  return (
    <div className="relative flex h-full flex-col">
      {(settings?.christmasDecor ?? DEFAULT_SETTINGS.christmasDecor) && <ChristmasDecor />}
      <CommandPalette open={commandsOpen} setOpen={setCommandsOpen} />
      <Snowfall enabled={settings?.snowfall ?? DEFAULT_SETTINGS.snowfall} />
      <div className="relative z-10 flex h-full min-h-0 flex-col">
        <TitleBar title={windowTitle(profile ?? null)} />
        {/* The sidebar floats as a glass panel; pages sit directly on the backdrop. */}
        <div className="flex min-h-0 flex-1 gap-1 p-2">
          <Sidebar onCommands={() => setCommandsOpen(true)} />
          <main id="main" className="min-w-0 flex-1" tabIndex={-1}>
            {/* Keyed by path so each page change replays the enter animation; query-string
              changes (calendar view, open task) stay on the same page and do not. */}
            <div key={location.pathname} className="h-full animate-enter">
              <Suspense fallback={<PageFallback />}>
                <Outlet />
              </Suspense>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

function PageFallback() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-text-muted" role="status">
      Loading…
    </div>
  );
}

/** Test-only hook to reset the one-time startup redirect between test renders. */
export function __resetStartPageForTests(): void {
  startPageApplied = false;
}
