//! Files attached to tasks.
//!
//! Copies live in `<app data>/attachments`, named by the attachment id plus the original
//! extension. The frontend never gets a path: every command takes a stored file name, which must
//! match that naming scheme, so it can only touch files inside the attachments folder.

use std::fs;
use std::io::{ErrorKind, Write};
use std::path::PathBuf;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager};

/// Same limit as the frontend (`MAX_ATTACHMENT_BYTES`).
const MAX_BYTES: usize = 50 * 1024 * 1024;
/// A copy being written; never a valid attachment name, so it cannot be confused with one.
const TEMP_SUFFIX: &str = ".tmp~";

/// `<uuid>` or `<uuid>.<ext>`, with a lower-case alphanumeric extension of at most 10 characters.
fn valid_name(name: &str) -> bool {
    let (id, ext) = match name.split_once('.') {
        Some((id, ext)) => (id, Some(ext)),
        None => (name, None),
    };
    let id_ok = id.len() == 36 && id.chars().all(|c| c.is_ascii_hexdigit() || c == '-');
    let ext_ok = match ext {
        None => true,
        Some(e) => {
            !e.is_empty()
                && e.len() <= 10
                && e.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
        }
    };
    id_ok && ext_ok
}

fn folder(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Could not find the app data folder: {e}"))?
        .join("attachments");
    fs::create_dir_all(&dir).map_err(|e| format!("Could not create the attachments folder: {e}"))?;
    Ok(dir)
}

fn path_of(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    if !valid_name(name) {
        return Err("Invalid attachment name.".to_string());
    }
    Ok(folder(app)?.join(name))
}

/// Saves an attachment. The file name comes in the `x-file` header, the bytes as the raw body.
#[tauri::command]
pub fn attachment_write(app: AppHandle, request: Request<'_>) -> Result<(), String> {
    let name = request
        .headers()
        .get("x-file")
        .and_then(|v| v.to_str().ok())
        .ok_or("Missing attachment name.")?;
    let path = path_of(&app, name)?;
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("Expected the file contents.".to_string());
    };
    if bytes.len() > MAX_BYTES {
        return Err("The file is larger than 50 MB.".to_string());
    }
    let temp = path.with_file_name(format!("{name}{TEMP_SUFFIX}"));
    let write = || -> std::io::Result<()> {
        let mut file = fs::File::create(&temp)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        fs::rename(&temp, &path)
    };
    write().map_err(|e| {
        let _ = fs::remove_file(&temp);
        format!("Could not save the attachment: {e}")
    })
}

/// The bytes of an attachment (used for image previews).
#[tauri::command]
pub fn attachment_read(app: AppHandle, file: String) -> Result<Response, String> {
    let path = path_of(&app, &file)?;
    let bytes = fs::read(&path).map_err(|e| format!("Could not read the attachment: {e}"))?;
    Ok(Response::new(bytes))
}

/// Opens an attachment with the program Windows uses for its type.
#[tauri::command]
pub fn attachment_open(app: AppHandle, file: String) -> Result<(), String> {
    let path = path_of(&app, &file)?;
    if !path.is_file() {
        return Err("The attached file is missing.".to_string());
    }
    crate::shell::open_with_default(&path).map_err(|e| format!("Could not open the attachment: {e}"))
}

/// Shows the stored copy selected in Explorer.
#[tauri::command]
pub fn attachment_reveal(app: AppHandle, file: String) -> Result<(), String> {
    let path = path_of(&app, &file)?;
    if !path.is_file() {
        return Err("The attached file is missing.".to_string());
    }
    crate::shell::reveal(&path).map_err(|e| format!("Could not open the folder: {e}"))
}

#[tauri::command]
pub fn attachment_delete(app: AppHandle, file: String) -> Result<(), String> {
    let path = path_of(&app, &file)?;
    match fs::remove_file(&path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Could not delete the attachment: {e}")),
    }
}

/// Deletes stored files that no task refers to any more (for example after a task was deleted).
/// Only names that follow the attachment naming scheme are ever removed.
#[tauri::command]
pub fn attachment_prune(app: AppHandle, keep: Vec<String>) -> Result<u32, String> {
    let dir = folder(&app)?;
    let entries = fs::read_dir(&dir).map_err(|e| format!("Could not list attachments: {e}"))?;
    let mut removed = 0;
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        let stray_part = name.ends_with(TEMP_SUFFIX);
        let unused = (valid_name(&name) && !keep.contains(&name)) || stray_part;
        if unused && fs::remove_file(entry.path()).is_ok() {
            removed += 1;
        }
    }
    Ok(removed)
}

#[cfg(test)]
mod tests {
    use super::valid_name;

    #[test]
    fn only_attachment_names_are_accepted() {
        assert!(valid_name("0b7a3c2e-1d4f-4a6b-9c8d-7e6f5a4b3c2d"));
        assert!(valid_name("0b7a3c2e-1d4f-4a6b-9c8d-7e6f5a4b3c2d.pdf"));
        assert!(!valid_name("../nexdo-data.json"));
        assert!(!valid_name("0b7a3c2e-1d4f-4a6b-9c8d-7e6f5a4b3c2d.PDF"));
        assert!(!valid_name("0b7a3c2e-1d4f-4a6b-9c8d-7e6f5a4b3c2d.tar.gz"));
        assert!(!valid_name("0b7a3c2e-1d4f-4a6b-9c8d-7e6f5a4b3c2d\\..\\x"));
        assert!(!valid_name("nexdo-data.json"));
    }
}
