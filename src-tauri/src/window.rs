//! Main window and system tray behaviour.

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager};

// Keep reminders and the focus timer alive even when the window is in the tray.
#[cfg(windows)]
pub fn set_background_memory(app: &AppHandle, background: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
    };
    use windows_core::Interface;

    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    // SAFETY: with_webview runs on the UI thread. No COM pointers leave this callback.
    let _ = window.with_webview(move |view| unsafe {
        let Ok(core) = view.controller().CoreWebView2() else {
            return;
        };
        // Older WebView2 runtimes may not expose this interface.
        if let Ok(core) = core.cast::<ICoreWebView2_19>() {
            let level = if background {
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
            } else {
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
            };
            let _ = core.SetMemoryUsageTargetLevel(level);
        }
    });
}

// Validate the normal rectangle BEFORE maximizing. Once maximized, inner_size()
// only reports the monitor bounds and the broken restore rectangle stays hidden.
pub fn restore_main(app: &AppHandle) -> tauri::Result<()> {
    use tauri_plugin_window_state::{StateFlags, WindowExt, DEFAULT_FILENAME};

    let Some(window) = app.get_webview_window("main") else {
        return Ok(());
    };
    let Some(config) = app.config().app.windows.iter().find(|w| w.label == "main") else {
        return Ok(());
    };
    let path = app.path().app_config_dir()?.join(DEFAULT_FILENAME);
    let saved = std::fs::read(path)
        .ok()
        .and_then(|bytes| serde_json::from_slice::<serde_json::Value>(&bytes).ok());
    let scale = window.scale_factor()?;
    let mut flags = StateFlags::MAXIMIZED | StateFlags::FULLSCREEN;
    if let Some(main) = saved.as_ref().and_then(|data| data.get("main")) {
        let width = main["width"].as_f64().unwrap_or_default() / scale;
        let height = main["height"].as_f64().unwrap_or_default() / scale;
        if width.round() >= config.min_width.unwrap_or_default()
            && height.round() >= config.min_height.unwrap_or_default()
        {
            flags |= StateFlags::SIZE | StateFlags::POSITION;
        } else {
            window.center()?;
        }
    }
    window.restore_state(flags)
}

// Windows can report an iconic rectangle (e.g. 144x19) while minimizing to the tray.
// Never reuse that rectangle as the normal window size, including on older installations.
pub fn repair_main_bounds(app: &AppHandle) -> tauri::Result<()> {
    let Some(window) = app.get_webview_window("main") else {
        return Ok(());
    };
    let Some(config) = app.config().app.windows.iter().find(|w| w.label == "main") else {
        return Ok(());
    };
    if window.is_minimized()? || window.is_maximized()? || window.is_fullscreen()? {
        return Ok(());
    }
    let size = window.inner_size()?.to_logical::<f64>(window.scale_factor()?);
    if size.width.round() < config.min_width.unwrap_or_default()
        || size.height.round() < config.min_height.unwrap_or_default()
    {
        window.set_size(tauri::LogicalSize::new(config.width, config.height))?;
        window.center()?;
    }
    Ok(())
}

/// Restores, shows and focuses the main window (used by tray, shortcut and second launches).
pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = repair_main_bounds(app);
        let _ = window.show();
        let _ = window.set_focus();
    }
}

pub fn install_tray(app: &AppHandle) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show", "Show Nexdo", true, None::<&str>)?;
    let quick = MenuItem::with_id(app, "quick_add", "Quick add task", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Nexdo", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &quick, &separator, &quit])?;

    let mut builder = TrayIconBuilder::with_id("main-tray")
        .tooltip("Nexdo")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => show_main(app),
            "quick_add" => {
                show_main(app);
                let _ = app.emit("quick-add", ());
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}
