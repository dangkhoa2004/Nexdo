import { useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useSettings } from "@/hooks/use-settings";
import { applyTheme } from "@/lib/theme";
import { syncWindowBehavior } from "@/infrastructure/tauri/platform";
import type { Repositories } from "@/infrastructure/container";
import { TooltipProvider } from "@/components/ui/primitives";
import { ReminderScheduler } from "@/features/reminders/reminder-scheduler";
import { QuickAddDialog } from "@/features/tasks/QuickAddDialog";
import { useUiStore } from "@/stores/ui-store";
import { useTauriEvents } from "@/hooks/use-tauri-events";
import { RepoContext } from "./repo-context";
import { I18nProvider } from "@/i18n/react";
import { resolveLanguage } from "@/i18n/core";
import { WindowTitleSync } from "@/features/profile/ProfileGate";
import { AppContextMenu } from "@/components/layout/AppContextMenu";
import noelButtonRed from "@/assets/christmas/button-red.webp";

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
      mutations: { retry: 0 },
    },
  });
}

/** Keeps theme/accent/density and window behaviour in step with persisted settings. */
function SettingsSync() {
  const { data: settings } = useSettings();
  useEffect(() => {
    if (!settings) return;
    applyTheme(settings.themeMode, settings.accent, settings.density);
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (settings.themeMode !== "system" || !media) return;
    const onChange = () => {
      applyTheme(settings.themeMode, settings.accent, settings.density);
    };
    media.addEventListener("change", onChange);
    return () => {
      media.removeEventListener("change", onChange);
    };
  }, [settings]);

  // Christmas artwork: marks the root so the Noel button style applies, and passes the artwork in.
  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-christmas", settings?.christmasDecor ?? false);
    root.style.setProperty("--noel-button", `url("${noelButtonRed}")`);
  }, [settings?.christmasDecor]);

  useEffect(() => {
    if (!settings) return;
    void syncWindowBehavior(settings).catch(() => undefined);
  }, [settings]);
  return null;
}

function AppEventBridge() {
  const openQuickAdd = useUiStore((s) => s.openQuickAdd);
  useTauriEvents({ onQuickAdd: openQuickAdd });
  return null;
}

export function AppProviders({
  repos,
  queryClient,
  children,
}: {
  repos: Repositories;
  queryClient?: QueryClient;
  children: ReactNode;
}) {
  const [client] = useState(() => queryClient ?? createAppQueryClient());
  return (
    <RepoContext.Provider value={repos}>
      <QueryClientProvider client={client}>
        <LanguageScope>
          <TooltipProvider>
            <SettingsSync />
            <WindowTitleSync />
            <AppEventBridge />
            <ReminderScheduler />
            <QuickAddDialog />
            <AppContextMenu />
            {children}
          </TooltipProvider>
        </LanguageScope>
      </QueryClientProvider>
    </RepoContext.Provider>
  );
}

/** Applies the language setting to everything below it. */
function LanguageScope({ children }: { children: ReactNode }) {
  const { data: settings } = useSettings();
  return <I18nProvider language={resolveLanguage(settings?.language)}>{children}</I18nProvider>;
}

/** Convenience hook for components that need the client to invalidate caches. */
export function useInvalidate() {
  const qc = useQueryClient();
  return (...domains: readonly string[]) => {
    for (const d of domains) void qc.invalidateQueries({ queryKey: [d] });
  };
}
