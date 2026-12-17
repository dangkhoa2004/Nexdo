mod attachments;
mod notify;
mod shell;
mod store;
#[cfg(desktop)]
mod window;

use serde::Serialize;
use store::DataFiles;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};
#[cfg(desktop)]
use tauri::{Emitter, WindowEvent};
#[cfg(desktop)]
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

/// Global Quick Add shortcut. If another application already owns it, registration fails and the
/// failure is reported to the UI instead of crashing or silently doing nothing.
pub const QUICK_ADD_ACCELERATOR: &str = "CommandOrControl+Alt+N";

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShortcutStatus {
    accelerator: String,
    registered: bool,
    message: Option<String>,
}

pub struct AppState {
    pub data: DataFiles,
    pub close_to_tray: AtomicBool,
    pub minimize_to_tray: AtomicBool,
    pub shortcut: Mutex<ShortcutStatus>,
}

/// Contents of the data file (`which` = "main") or of the previous save ("backup").
#[tauri::command]
fn data_read(state: State<'_, AppState>, which: String) -> Result<Option<String>, String> {
    state.data.read(&which)
}

/// Atomically replaces the data file; the previous version is kept as the backup.
#[tauri::command]
fn data_write(state: State<'_, AppState>, contents: String) -> Result<(), String> {
    state.data.write(&contents)
}

/// Moves an unreadable data file aside so recovery never overwrites it.
#[tauri::command]
fn data_quarantine(state: State<'_, AppState>) -> Result<String, String> {
    state.data.quarantine()
}

/// Copies the data file into the backups folder and returns the copy's path.
#[tauri::command]
fn data_backup(state: State<'_, AppState>) -> Result<String, String> {
    state.data.backup()
}

/// Opens Windows Explorer on the data folder with the data file selected.
#[tauri::command]
fn reveal_data_file(state: State<'_, AppState>) -> Result<(), String> {
    let path = state.data.main_path();
    shell::reveal(&path).map_err(|e| format!("Could not open the folder: {e}"))
}

#[tauri::command]
fn data_location(state: State<'_, AppState>) -> String {
    state.data.main_path().to_string_lossy().into_owned()
}

#[tauri::command]
fn minimize_main(window: tauri::WebviewWindow, state: State<'_, AppState>) -> Result<(), String> {
    #[cfg(desktop)]
    {
        // Hide directly so the state plugin keeps the last normal bounds.
        if state.minimize_to_tray.load(Ordering::Relaxed) {
            window.hide()
        } else {
            window.minimize()
        }
        .map_err(|err| err.to_string())
    }
    // A phone app has no window to minimize.
    #[cfg(mobile)]
    {
        let _ = (window, state);
        Ok(())
    }
}

#[tauri::command]
fn set_window_behavior(state: State<'_, AppState>, close_to_tray: bool, minimize_to_tray: bool) {
    state.close_to_tray.store(close_to_tray, Ordering::Relaxed);
    state.minimize_to_tray.store(minimize_to_tray, Ordering::Relaxed);
}

#[tauri::command]
fn shortcut_status(state: State<'_, AppState>) -> ShortcutStatus {
    state
        .shortcut
        .lock()
        .map(|s| s.clone())
        .unwrap_or(ShortcutStatus {
            accelerator: QUICK_ADD_ACCELERATOR.to_string(),
            registered: false,
            message: Some("Shortcut status is unavailable.".to_string()),
        })
}

#[tauri::command]
fn show_main_window(app: AppHandle) {
    #[cfg(desktop)]
    window::show_main(&app);
    #[cfg(mobile)]
    let _ = app;
}

#[cfg(desktop)]
fn register_quick_add(app: &AppHandle) {
    let status = match app.global_shortcut().register(QUICK_ADD_ACCELERATOR) {
        Ok(()) => ShortcutStatus {
            accelerator: QUICK_ADD_ACCELERATOR.to_string(),
            registered: true,
            message: None,
        },
        Err(err) => ShortcutStatus {
            accelerator: QUICK_ADD_ACCELERATOR.to_string(),
            registered: false,
            message: Some(format!(
                "Quick Add shortcut is in use by another application ({err})."
            )),
        },
    };
    if let Some(state) = app.try_state::<AppState>() {
        if let Ok(mut slot) = state.shortcut.lock() {
            *slot = status;
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().plugin(tauri_plugin_notification::init());
    #[cfg(desktop)]
    let builder = desktop_plugins(builder);
    builder
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&data_dir)?;
            app.manage(AppState {
                data: DataFiles::new(data_dir),
                close_to_tray: AtomicBool::new(true),
                minimize_to_tray: AtomicBool::new(false),
                shortcut: Mutex::new(ShortcutStatus {
                    accelerator: QUICK_ADD_ACCELERATOR.to_string(),
                    registered: false,
                    message: Some("Not registered yet.".to_string()),
                }),
            });
            #[cfg(desktop)]
            {
                window::restore_main(app.handle())?;
                window::install_tray(app.handle())?;
                register_quick_add(app.handle());
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            data_read,
            attachments::attachment_write,
            attachments::attachment_read,
            attachments::attachment_open,
            attachments::attachment_delete,
            attachments::attachment_prune,
            data_write,
            data_quarantine,
            data_backup,
            data_location,
            reveal_data_file,
            shell::open_link,
            shell::reveal_link,
            attachments::attachment_reveal,
            minimize_main,
            set_window_behavior,
            shortcut_status,
            show_main_window,
            notify::show_notification,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Nexdo");
}

/// Tray, autostart, global shortcut, single instance and window state: Windows only.
#[cfg(desktop)]
fn desktop_plugins(builder: tauri::Builder<tauri::Wry>) -> tauri::Builder<tauri::Wry> {
    builder
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            window::show_main(app);
        }))
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .skip_initial_state("main")
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        window::show_main(app);
                        let _ = app.emit("quick-add", ());
                    }
                })
                .build(),
        )
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            let Some(state) = window.try_state::<AppState>() else {
                return;
            };
            match event {
                #[cfg(windows)]
                WindowEvent::Focused(focused) => {
                    if *focused {
                        let _ = window::repair_main_bounds(window.app_handle());
                    }
                    window::set_background_memory(window.app_handle(), !*focused);
                }
                WindowEvent::CloseRequested { api, .. } => {
                    if state.close_to_tray.load(Ordering::Relaxed) {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
                // A taskbar minimize must never be converted into a tray hide.
                WindowEvent::Resized(size) if size.width < 400 || size.height < 200 => {
                    let _ = window::repair_main_bounds(window.app_handle());
                }
                _ => {}
            }
        })
}
