//! Handing things to Windows: opening a file with its default program, showing it selected in
//! Explorer, and opening a web address in the default browser.

use std::path::{Path, PathBuf};
use std::process::Command;

/// File types that would run code when opened. Links to them are shown in Explorer instead.
const RUNNABLE: &[&str] = &[
    "exe", "com", "bat", "cmd", "ps1", "psm1", "vbs", "vbe", "js", "jse", "wsf", "wsh", "msi",
    "msp", "scr", "pif", "lnk", "url", "hta", "cpl", "reg", "jar", "appref-ms", "application",
];

pub fn is_runnable(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| RUNNABLE.contains(&e.to_ascii_lowercase().as_str()))
}

/// Opens Explorer with `path` selected (or opens the folder itself).
#[cfg(windows)]
pub fn reveal(path: &Path) -> std::io::Result<()> {
    use std::os::windows::process::CommandExt;
    let mut command = Command::new("explorer.exe");
    if path.is_file() {
        // explorer.exe wants "/select," and the quoted path as one argument, which the standard
        // argument quoting would break for paths with spaces.
        command.raw_arg(format!("/select,\"{}\"", path.display()));
    } else if path.is_dir() {
        command.arg(path);
    } else if let Some(dir) = path.parent() {
        command.arg(dir);
    }
    command.spawn().map(|_| ())
}

#[cfg(not(windows))]
pub fn reveal(path: &Path) -> std::io::Result<()> {
    let dir = if path.is_dir() { path } else { path.parent().unwrap_or(path) };
    open_with_default(dir)
}

/// Opens a file or folder with the program Windows uses for it.
#[cfg(windows)]
pub fn open_with_default(path: &Path) -> std::io::Result<()> {
    Command::new("explorer.exe").arg(path).spawn().map(|_| ())
}

#[cfg(not(windows))]
pub fn open_with_default(path: &Path) -> std::io::Result<()> {
    let program = if cfg!(target_os = "macos") { "open" } else { "xdg-open" };
    Command::new(program).arg(path).spawn().map(|_| ())
}

/// A web address the browser may open: http or https, no spaces or quotes.
fn valid_web_address(url: &str) -> bool {
    let lower = url.to_ascii_lowercase();
    (lower.starts_with("https://") || lower.starts_with("http://"))
        && url.len() <= 2000
        && !url.chars().any(|c| c.is_whitespace() || c.is_control() || c == '"')
}

#[cfg(windows)]
fn open_web(url: &str) -> std::io::Result<()> {
    Command::new("rundll32.exe")
        .arg("url.dll,FileProtocolHandler")
        .arg(url)
        .spawn()
        .map(|_| ())
}

#[cfg(not(windows))]
fn open_web(url: &str) -> std::io::Result<()> {
    let program = if cfg!(target_os = "macos") { "open" } else { "xdg-open" };
    Command::new(program).arg(url).spawn().map(|_| ())
}

fn linked_path(target: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(target);
    if !path.is_absolute() {
        return Err("The link is not valid.".to_string());
    }
    if !path.exists() {
        return Err("The linked file or folder was not found.".to_string());
    }
    Ok(path)
}

/// Opens a link attached to a task: a web address in the browser, a folder in Explorer, a file
/// with its default program. Programs and scripts are never started: they are shown in Explorer.
#[tauri::command]
pub fn open_link(target: String) -> Result<(), String> {
    if valid_web_address(&target) {
        return open_web(&target).map_err(|e| format!("Could not open the link: {e}"));
    }
    let path = linked_path(&target)?;
    let result = if path.is_file() && is_runnable(&path) {
        reveal(&path)
    } else {
        open_with_default(&path)
    };
    result.map_err(|e| format!("Could not open the link: {e}"))
}

/// Shows a linked file or folder in Explorer.
#[tauri::command]
pub fn reveal_link(target: String) -> Result<(), String> {
    let path = linked_path(&target)?;
    reveal(&path).map_err(|e| format!("Could not open the folder: {e}"))
}

#[cfg(test)]
mod tests {
    use super::{is_runnable, valid_web_address};
    use std::path::Path;

    #[test]
    fn only_plain_web_addresses_go_to_the_browser() {
        assert!(valid_web_address("https://example.com/a?b=c&d=e"));
        assert!(valid_web_address("HTTP://example.com"));
        assert!(!valid_web_address("file:///C:/Windows/System32/calc.exe"));
        assert!(!valid_web_address("https://example.com/a b"));
        assert!(!valid_web_address("https://example.com/\"x"));
        assert!(!valid_web_address("javascript:alert(1)"));
    }

    #[test]
    fn programs_and_scripts_are_not_opened() {
        assert!(is_runnable(Path::new(r"C:\x\setup.EXE")));
        assert!(is_runnable(Path::new(r"C:\x\run.ps1")));
        assert!(!is_runnable(Path::new(r"C:\x\report.pdf")));
        assert!(!is_runnable(Path::new(r"C:\x\folder")));
    }
}
