/**
 * Thin adapter over Tauri plugins and commands. Every function degrades to a safe no-op or a
 * clear "unavailable" answer when the app runs outside the Tauri shell (for example in tests or a
 * plain browser preview), so the UI never throws because of the host.
 */
import { invoke } from "@tauri-apps/api/core";
import type { AppSettings } from "@/domain/types";

export function isTauriHost(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export interface ShortcutStatus {
  accelerator: string;
  registered: boolean;
  message: string | null;
}

export async function syncWindowBehavior(
  settings: Pick<AppSettings, "closeToTray" | "minimizeToTray">,
): Promise<void> {
  if (!isTauriHost()) return;
  await invoke("set_window_behavior", {
    closeToTray: settings.closeToTray,
    minimizeToTray: settings.minimizeToTray,
  });
}

export async function getShortcutStatus(): Promise<ShortcutStatus | null> {
  if (!isTauriHost()) return null;
  return invoke<ShortcutStatus>("shortcut_status");
}

/** Sets the OS window title (taskbar, Alt+Tab). */
export async function setWindowTitle(title: string): Promise<void> {
  if (!isTauriHost()) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  await getCurrentWindow().setTitle(title);
}

/** Copies the current data file into the backups folder and returns the copy's path. */
export async function backupData(): Promise<string | null> {
  if (!isTauriHost()) return null;
  return invoke<string>("data_backup");
}

/** Full path of the JSON data file. */
export async function getDataFileLocation(): Promise<string | null> {
  if (!isTauriHost()) return null;
  return invoke<string>("data_location");
}

/** Opens Windows Explorer with the data file selected. */
export async function revealDataFile(): Promise<void> {
  if (!isTauriHost()) return;
  await invoke("reveal_data_file");
}

export async function sendNotification(title: string, body: string): Promise<boolean> {
  if (!isTauriHost()) return false;
  const notification = await import("@tauri-apps/plugin-notification");
  let granted = await notification.isPermissionGranted();
  if (!granted) {
    granted = (await notification.requestPermission()) === "granted";
  }
  if (!granted) return false;
  try {
    // Sent from Rust so Windows shows Nexdo's name and icon in every build (see notify.rs).
    await invoke("show_notification", { title, body });
  } catch {
    notification.sendNotification({ title, body });
  }
  return true;
}

export async function getLaunchAtStartup(): Promise<boolean> {
  if (!isTauriHost()) return false;
  const autostart = await import("@tauri-apps/plugin-autostart");
  return autostart.isEnabled();
}

export async function setLaunchAtStartup(enabled: boolean): Promise<void> {
  if (!isTauriHost()) return;
  const autostart = await import("@tauri-apps/plugin-autostart");
  if (enabled) await autostart.enable();
  else await autostart.disable();
}
