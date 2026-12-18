import { FolderOpen } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { PriorityBadge } from "@/features/tasks/priority";
import { useSettings, useSaveSettings } from "@/hooks/use-settings";
import {
  Button,
  Card,
  Input,
  PageHeader,
  Select,
  SegmentedControl,
  Skeleton,
  Switch,
} from "@/components/ui/primitives";
import { ACCENT_TOKENS } from "@/lib/theme";
import {
  ACCENTS,
  LANGUAGE_PREFERENCES,
  START_PAGES,
  TASK_PRIORITIES,
  THEME_MODES,
  SORT_MODES,
  type AppSettings,
  type LanguageSetting,
  type StartPage,
  type ThemeMode,
} from "@/domain/types";
import {
  backupData,
  getDataFileLocation,
  revealDataFile,
  getLaunchAtStartup,
  setLaunchAtStartup,
  getShortcutStatus,
  isTauriHost,
  type ShortcutStatus,
} from "@/infrastructure/tauri/platform";
import { APP_INFO } from "@/lib/app-info";
import { cn } from "@/lib/cn";
import { useQuery } from "@tanstack/react-query";
import { useProfile } from "@/hooks/use-profile";
import { ProfileForm } from "@/features/profile/ProfileForm";
import { reminderMessages } from "@/features/tasks/TaskForm";
import { common, errorText } from "@/i18n/common";
import { LANGUAGE_NAMES } from "@/i18n/core";
import { useMessages } from "@/i18n/react";
import { settingsMessages } from "./messages";
import { isTouchOS } from "@/hooks/use-phone";

export function SettingsPage() {
  const { data: settings, isPending } = useSettings();
  if (isPending || !settings) {
    return (
      <div className="px-8 py-7" aria-busy="true">
        <Skeleton className="h-64" />
      </div>
    );
  }
  return <SettingsForm settings={settings} />;
}

function SettingsForm({ settings }: { settings: AppSettings }) {
  const save = useSaveSettings();
  const t = useMessages(settingsMessages);
  const c = useMessages(common);
  const reminders = useMessages(reminderMessages);
  const put = (patch: Partial<AppSettings>) => {
    save.mutate(patch);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-6 overflow-x-hidden overflow-y-auto px-4 py-5 sm:px-8 sm:py-7">
      <PageHeader title={t.title} subtitle={t.subtitle} />

      <ProfileSection />
      <Section title={t.appearance} description={t.appearanceBody}>
        <Row label={t.language}>
          <Select
            value={settings.language}
            onChange={(e) => {
              put({ language: e.target.value as LanguageSetting });
            }}
            aria-label={t.language}
            className="w-56"
          >
            {LANGUAGE_PREFERENCES.map((l) => (
              <option key={l} value={l}>
                {l === "system" ? t.languageSystem : LANGUAGE_NAMES[l]}
              </option>
            ))}
          </Select>
        </Row>
        <Row label={t.theme}>
          <SegmentedControl<ThemeMode>
            label={t.theme}
            value={settings.themeMode}
            options={THEME_MODES.map((m) => ({
              value: m,
              label: t.themes[m],
            }))}
            onChange={(themeMode) => {
              put({ themeMode });
            }}
          />
        </Row>
        <Row label={t.accent}>
          <div role="radiogroup" aria-label={t.accent} className="flex flex-wrap gap-2">
            {ACCENTS.map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={settings.accent === a}
                aria-label={t.accents[a]}
                onClick={() => {
                  put({ accent: a });
                }}
                className={cn(
                  "h-7 w-7 rounded-full border-2",
                  settings.accent === a ? "border-text-primary" : "border-transparent",
                )}
                style={{ background: ACCENT_TOKENS[a].dark.primary }}
              />
            ))}
          </div>
        </Row>
        <Row label={t.density}>
          <SegmentedControl<AppSettings["density"]>
            label={t.density}
            value={settings.density}
            options={[
              { value: "comfortable", label: t.comfortable },
              { value: "compact", label: t.compact },
            ]}
            onChange={(density) => {
              put({ density });
            }}
          />
        </Row>
      </Section>

      <Section title={t.general} description={t.generalBody}>
        {/* Autostart, tray and global shortcut only exist on desktop. */}
        {!isTouchOS && (
          <>
            <LaunchAtStartupRow
              enabled={settings.launchAtStartup}
              onChange={(launchAtStartup) => {
                put({ launchAtStartup });
              }}
            />
            <ToggleRow
              label={t.minimizeToTray}
              checked={settings.minimizeToTray}
              onChange={(minimizeToTray) => {
                put({ minimizeToTray });
              }}
            />
            <ToggleRow
              label={t.closeToTray}
              checked={settings.closeToTray}
              onChange={(closeToTray) => {
                put({ closeToTray });
              }}
              hint={t.closeToTrayHint}
            />
          </>
        )}
        <Row label={t.startPage}>
          <Select
            value={settings.startPage}
            onChange={(e) => {
              put({ startPage: e.target.value as StartPage });
            }}
            className="w-56"
            aria-label={t.startPage}
          >
            {START_PAGES.map((p) => (
              <option key={p} value={p}>
                {t.startPages[p]}
              </option>
            ))}
          </Select>
        </Row>
        {!isTouchOS && <ShortcutRow />}
      </Section>

      <Section title={t.tasks} description={t.tasksBody}>
        <Row label={t.defaultPriority}>
          <Select
            value={settings.defaultPriority}
            onChange={(e) => {
              put({ defaultPriority: e.target.value as AppSettings["defaultPriority"] });
            }}
            className="w-56"
            aria-label={t.defaultPriority}
            renderItem={(value) => (
              <PriorityBadge priority={value as AppSettings["defaultPriority"]} />
            )}
          >
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {c.priority[p]}
              </option>
            ))}
          </Select>
        </Row>
        <Row label={t.defaultSort}>
          <Select
            value={settings.defaultSort}
            onChange={(e) => {
              put({ defaultSort: e.target.value as AppSettings["defaultSort"] });
            }}
            className="w-56"
            aria-label={t.defaultSort}
          >
            {SORT_MODES.map((s) => (
              <option key={s} value={s}>
                {t.sorts[s]}
              </option>
            ))}
          </Select>
        </Row>
        <Row label={t.weekStart}>
          <SegmentedControl<"0" | "1">
            label={t.weekStartDay}
            value={String(settings.weekStart) as "0" | "1"}
            options={[
              { value: "1", label: t.monday },
              { value: "0", label: t.sunday },
            ]}
            onChange={(v) => {
              put({ weekStart: v === "1" ? 1 : 0 });
            }}
          />
        </Row>
        <Row label={t.defaultReminder}>
          <Select
            value={String(settings.reminderDefaultOffsetMinutes)}
            onChange={(e) => {
              put({ reminderDefaultOffsetMinutes: Number(e.target.value) });
            }}
            className="w-56"
            aria-label={t.defaultReminder}
          >
            {(["0", "5", "15", "30", "60", "1440"] as const).map((v) => (
              <option key={v} value={v}>
                {reminders[v]}
              </option>
            ))}
          </Select>
        </Row>
      </Section>

      <Section title={t.focus} description={t.focusBody}>
        <NumberRow
          label={t.focusDuration}
          value={settings.focusDurationMin}
          min={1}
          max={180}
          onChange={(focusDurationMin) => {
            put({ focusDurationMin });
          }}
        />
        <NumberRow
          label={t.shortBreak}
          value={settings.shortBreakMin}
          min={1}
          max={60}
          onChange={(shortBreakMin) => {
            put({ shortBreakMin });
          }}
        />
        <NumberRow
          label={t.longBreak}
          value={settings.longBreakMin}
          min={1}
          max={120}
          onChange={(longBreakMin) => {
            put({ longBreakMin });
          }}
        />
        <NumberRow
          label={t.longBreakEvery}
          value={settings.longBreakEvery}
          min={2}
          max={12}
          onChange={(longBreakEvery) => {
            put({ longBreakEvery });
          }}
        />
        <ToggleRow
          label={t.snowfall}
          checked={settings.snowfall}
          onChange={(snowfall) => {
            put({ snowfall });
          }}
        />
        <ToggleRow
          label={t.christmasDecor}
          checked={settings.christmasDecor}
          onChange={(christmasDecor) => {
            put({ christmasDecor });
          }}
        />
        <ToggleRow
          label={t.focusNotify}
          checked={settings.focusNotifications}
          onChange={(focusNotifications) => {
            put({ focusNotifications });
          }}
        />
      </Section>

      {/* Show in folder and backup are desktop only. */}
      {!isTouchOS && <DataSection />}

      <Section title={t.about} description={t.aboutBody}>
        <Row label={t.application}>
          <span className="text-sm text-text-primary">{APP_INFO.name}</span>
        </Row>
        <Row label={t.version}>
          <span className="text-sm text-text-primary">{APP_INFO.version}</span>
        </Row>
        <Row label={t.build}>
          <span className="text-sm text-text-primary">
            {APP_INFO.build === "Release" ? t.builds.release : t.builds.development}
          </span>
        </Row>
        <Row label={t.license}>
          <span className="text-sm text-text-secondary">{t.licenseText}</span>
        </Row>
      </Section>
    </div>
  );
}

function ProfileSection() {
  const { data: profile } = useProfile();
  const [saved, setSaved] = useState(false);
  const t = useMessages(settingsMessages);
  return (
    <Section title={t.profile} description={t.profileBody}>
      <div className="py-3">
        {profile ? (
          <ProfileForm
            key={`${profile.name}|${profile.birthDate}`}
            initial={profile}
            submitLabel={t.saveProfile}
            onSaved={() => {
              setSaved(true);
            }}
          />
        ) : null}
        {saved ? (
          <p role="status" className="mt-2 text-right text-xs text-text-secondary">
            {t.profileSaved}
          </p>
        ) : null}
      </div>
    </Section>
  );
}

function DataSection() {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const host = isTauriHost();
  const t = useMessages(settingsMessages);
  const { data: location } = useQuery({
    queryKey: ["dataFileLocation"],
    queryFn: getDataFileLocation,
    staleTime: Infinity,
  });
  return (
    <Section title={t.data} description={t.dataBody}>
      <Row label={t.dataFile}>
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="max-w-md truncate text-right text-xs text-text-secondary select-text"
            title={location ?? undefined}
          >
            {location ?? t.desktopOnly}
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={!host}
            onClick={() => {
              revealDataFile().catch((e: unknown) => {
                setMessage(errorText(e, t.showInFolderFailed));
              });
            }}
          >
            <FolderOpen size={14} aria-hidden="true" />
            {t.showInFolder}
          </Button>
        </div>
      </Row>
      <Row label={t.backup}>
        <div className="flex flex-col items-end gap-2">
          <Button
            size="sm"
            disabled={!host || busy}
            onClick={async () => {
              setBusy(true);
              try {
                const path = await backupData();
                setMessage(path ? t.backupSaved(path) : t.backupDesktopOnly);
              } catch (e) {
                setMessage(errorText(e, t.backupFailed));
              } finally {
                setBusy(false);
              }
            }}
          >
            {t.backupNow}
          </Button>
          {message ? (
            <p role="status" className="max-w-md text-right text-xs text-text-secondary">
              {message}
            </p>
          ) : null}
        </div>
      </Row>
      <p className="text-xs text-text-muted">{t.dataNote}</p>
    </Section>
  );
}

function LaunchAtStartupRow({
  enabled,
  onChange,
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  const [pending, setPending] = useState(false);
  const [actual, setActual] = useState<boolean | null>(null);
  const { data } = useQuery({
    queryKey: ["autostart"],
    queryFn: getLaunchAtStartup,
    enabled: isTauriHost(),
    staleTime: 60_000,
  });
  useEffect(() => {
    if (data !== undefined) setActual(data);
  }, [data]);
  const shown = actual ?? enabled;
  const t = useMessages(settingsMessages);
  return (
    <ToggleRow
      label={t.launchAtStartup}
      checked={shown}
      disabled={pending}
      hint={isTauriHost() ? undefined : t.desktopOnlyDot}
      onChange={async (next) => {
        setPending(true);
        try {
          await setLaunchAtStartup(next);
          setActual(next);
          onChange(next);
        } finally {
          setPending(false);
        }
      }}
    />
  );
}

function ShortcutRow() {
  const { data } = useQuery<ShortcutStatus | null>({
    queryKey: ["shortcut-status"],
    queryFn: getShortcutStatus,
    enabled: isTauriHost(),
  });
  const t = useMessages(settingsMessages);
  return (
    <Row label={t.shortcut}>
      <div className="text-right">
        <p className="text-sm text-text-primary">{data?.accelerator ?? "Ctrl+Alt+N"}</p>
        <p
          className={cn("text-xs", data?.registered === false ? "text-warning" : "text-text-muted")}
        >
          {!isTauriHost()
            ? t.desktopOnlyDot
            : data === undefined
              ? t.checking
              : data?.registered
                ? t.shortcutActive
                : (data?.message ?? t.shortcutInactive)}
        </p>
      </div>
    </Row>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
        <p className="text-xs text-text-muted">{description}</p>
      </div>
      <div className="flex flex-col divide-y divide-border">{children}</div>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
      <span className="text-sm text-text-primary">{label}</span>
      {children}
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
  hint,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 sm:gap-6">
      <div className="min-w-0">
        <span className="text-sm text-text-primary">{label}</span>
        {hint ? <p className="text-xs text-text-muted">{hint}</p> : null}
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        label={label}
        disabled={disabled ?? false}
      />
    </div>
  );
}

function NumberRow({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    setDraft(String(value));
  }, [value]);
  return (
    <Row label={label}>
      <Input
        type="number"
        min={min}
        max={max}
        value={draft}
        aria-label={label}
        className="w-28 text-right"
        onChange={(e) => {
          setDraft(e.target.value);
        }}
        onBlur={() => {
          const n = Math.round(Number(draft));
          if (!Number.isFinite(n) || n < min || n > max) {
            setDraft(String(value));
            return;
          }
          if (n !== value) onChange(n);
        }}
      />
    </Row>
  );
}
