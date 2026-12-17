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
import { Menu } from "lucide-react";
import { IconButton } from "@/components/ui/primitives";
import { isTouchOS, useIsPhone } from "@/hooks/use-phone";

let startPageApplied = false;

/** Frame shared by every page: title bar, sidebar and the routed content. */
export function AppShell() {
  const [commandsOpen, setCommandsOpen] = useState(false);
  const openQuickAdd = useUiStore((s) => s.openQuickAdd);
  const navigate = useNavigate();
  const location = useLocation();
  const { data: settings } = useSettings();
  const { data: profile } = useProfile();
  const phone = useIsPhone();
  const [menuOpen, setMenuOpen] = useState(false);
  // The drawer closes when a page is chosen.
  const [menuPath, setMenuPath] = useState(location.pathname);
  if (menuPath !== location.pathname) {
    setMenuPath(location.pathname);
    setMenuOpen(false);
  }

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
      {/* On a phone the artwork would sit on top of the content, so it is desktop only. */}
      {!phone && (settings?.christmasDecor ?? DEFAULT_SETTINGS.christmasDecor) && (
        <ChristmasDecor />
      )}
      <CommandPalette open={commandsOpen} setOpen={setCommandsOpen} />
      {/* Phones: snowfall redraws every frame, which drains battery. Skip it there. */}
      <Snowfall enabled={!isTouchOS && (settings?.snowfall ?? DEFAULT_SETTINGS.snowfall)} />
      <div className="relative z-10 flex h-full min-h-0 flex-col">
        {/* Android and iOS draw their own status bar; there is no window to control. */}
        {!isTouchOS && <TitleBar title={windowTitle(profile ?? null)} />}
        {phone && (
          <header className="safe-top flex shrink-0 items-center gap-2 px-3 pt-2">
            <IconButton label="Menu" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen}>
              <Menu size={20} />
            </IconButton>
            <span className="text-sm font-semibold text-text-primary">Nexdo</span>
          </header>
        )}
        {phone && menuOpen && (
          <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true">
            <button
              type="button"
              aria-label="Close"
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setMenuOpen(false)}
            />
            <div className="safe-top safe-bottom relative h-full animate-drawer p-2">
              <Sidebar
                onCommands={() => {
                  setMenuOpen(false);
                  setCommandsOpen(true);
                }}
                onClose={() => setMenuOpen(false)}
              />
            </div>
          </div>
        )}
        {/* The sidebar floats as a glass panel; pages sit directly on the backdrop. */}
        <div
          className={
            phone ? "safe-bottom flex min-h-0 flex-1 p-2" : "flex min-h-0 flex-1 gap-1 p-2"
          }
        >
          {!phone && <Sidebar onCommands={() => setCommandsOpen(true)} />}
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
