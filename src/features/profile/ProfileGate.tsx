import { useEffect, type ReactNode } from "react";
import { TitleBar } from "@/components/layout/TitleBar";
import { isTouchOS } from "@/hooks/use-phone";
import { windowTitle } from "@/domain/profile";
import { useProfile } from "@/hooks/use-profile";
import { setWindowTitle } from "@/infrastructure/tauri/platform";
import nexdoIcon from "@/assets/nexdo-icon.png";
import { ProfileForm } from "./ProfileForm";
import { Select } from "@/components/ui/primitives";
import { useSaveSettings } from "@/hooks/use-settings";
import { defineMessages, LANGUAGE_NAMES, LANGUAGES, type Language } from "@/i18n/core";
import { useLanguage, useMessages } from "@/i18n/react";

const messages = defineMessages({
  en: {
    welcome: "Welcome to Nexdo",
    intro: "Tell us a little about you to get started. This stays on this device.",
    start: "Get started",
    language: "Language",
  },
  vi: {
    welcome: "Chào mừng bạn đến với Nexdo",
    intro: "Cho Nexdo biết đôi chút về bạn để bắt đầu. Thông tin chỉ lưu trên máy này.",
    start: "Bắt đầu",
    language: "Ngôn ngữ",
  },
  zh: {
    welcome: "欢迎使用 Nexdo",
    intro: "简单介绍一下你自己即可开始。这些信息只保存在本机。",
    start: "开始使用",
    language: "语言",
  },
});

/** Keeps the OS window title (taskbar, Alt+Tab) and the document title as "Nexdo | <name>". */
export function WindowTitleSync() {
  const { data: profile } = useProfile();
  const title = windowTitle(profile ?? null);
  useEffect(() => {
    document.title = title;
    void setWindowTitle(title).catch(() => undefined);
  }, [title]);
  return null;
}

/** Shows first-run setup until a profile exists, then the app. */
export function ProfileGate({ children }: { children: ReactNode }) {
  const { data: profile, isPending } = useProfile();
  if (isPending) return null; // the data file is already in memory; this lasts one tick
  if (!profile) return <Welcome />;
  return children;
}

function Welcome() {
  const t = useMessages(messages);
  const language = useLanguage();
  const saveSettings = useSaveSettings();
  return (
    <div className="flex h-screen flex-col text-text-primary">
      {!isTouchOS && <TitleBar />}
      <main className="safe-top safe-bottom flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8">
        <section
          aria-labelledby="welcome-title"
          className="animate-enter glass-strong flex w-full max-w-md flex-col gap-7 rounded-(--radius-card) p-5 sm:p-8"
        >
          <div className="-mb-4 flex justify-end">
            <div className="w-40">
              <Select
                aria-label={t.language}
                value={language}
                onChange={(e) => {
                  saveSettings.mutate({ language: e.target.value as Language });
                }}
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {LANGUAGE_NAMES[l]}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <header className="flex flex-col items-center gap-3 text-center">
            <img src={nexdoIcon} alt="" className="h-20 w-20 rounded-2xl" draggable={false} />
            <div className="flex flex-col gap-1">
              <h1 id="welcome-title" className="text-xl font-semibold">
                {t.welcome}
              </h1>
              <p className="text-sm text-text-secondary">{t.intro}</p>
            </div>
          </header>
          <ProfileForm submitLabel={t.start} autoFocus />
        </section>
      </main>
    </div>
  );
}
