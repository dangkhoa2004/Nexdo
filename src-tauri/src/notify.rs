//! Desktop notifications that carry Nexdo's own name and icon on Windows.
//!
//! Windows shows a toast under the "app user model ID" it is sent with. The notification plugin
//! falls back to PowerShell's ID whenever the exe runs from `target\debug` or `target\release`
//! (that is, `tauri dev` and an uninstalled build), and an installed build only gets a name when
//! the Start menu shortcut is present. Registering Nexdo's ID under
//! `HKCU\Software\Classes\AppUserModelId` and sending the toast ourselves makes every build show
//! "Nexdo" with its icon. The key holds only a display name and an icon path.

use tauri::AppHandle;

/// Shows a notification titled `title` with `body`. Clicking it brings the main window forward.
#[tauri::command]
pub fn show_notification(app: AppHandle, title: String, body: String) -> Result<(), String> {
    imp::show(&app, &title, &body)
}

#[cfg(windows)]
mod imp {
    use std::path::PathBuf;
    use std::sync::OnceLock;
    use tauri::{AppHandle, Manager};
    use tauri_winrt_notification::Toast;
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    static ICON: &[u8] = include_bytes!("../icons/128x128.png");
    static REGISTERED: OnceLock<Option<PathBuf>> = OnceLock::new();

    /// Writes the icon next to the data and registers the ID once per run. Returns the icon path,
    /// or None if registration failed (the toast is then still shown, just without branding).
    fn register(app: &AppHandle) -> Option<PathBuf> {
        let id = app.config().identifier.clone();
        let dir = app.path().app_local_data_dir().ok()?;
        std::fs::create_dir_all(&dir).ok()?;
        let icon = dir.join("notification-icon.png");
        if std::fs::read(&icon).map(|b| b != ICON).unwrap_or(true) {
            std::fs::write(&icon, ICON).ok()?;
        }
        let (key, _) = RegKey::predef(HKEY_CURRENT_USER)
            .create_subkey(format!(r"Software\Classes\AppUserModelId\{id}"))
            .ok()?;
        key.set_value("DisplayName", &"Nexdo").ok()?;
        key.set_value("IconUri", &icon.to_string_lossy().to_string()).ok()?;
        Some(icon)
    }

    pub fn show(app: &AppHandle, title: &str, body: &str) -> Result<(), String> {
        let icon = REGISTERED.get_or_init(|| register(app));
        let id = if icon.is_some() {
            app.config().identifier.clone()
        } else {
            Toast::POWERSHELL_APP_ID.to_string()
        };
        let handle = app.clone();
        Toast::new(&id)
            .title(title)
            .text1(body)
            .on_activated(move |_| {
                crate::window::show_main(&handle);
                Ok(())
            })
            .show()
            .map_err(|e| format!("Could not show the notification: {e}"))
    }
}

#[cfg(not(windows))]
mod imp {
    use tauri::AppHandle;
    use tauri_plugin_notification::NotificationExt;

    pub fn show(app: &AppHandle, title: &str, body: &str) -> Result<(), String> {
        app.notification()
            .builder()
            .title(title)
            .body(body)
            .show()
            .map_err(|e| e.to_string())
    }
}
