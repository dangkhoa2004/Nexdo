//! The Nexdo data file: one JSON document in the app data folder.
//!
//! Writes are atomic. The new contents go to a temp file that is flushed to disk, the current
//! file is copied to `nexdo-data.json.bak`, and the temp file is renamed over the main file
//! (a same-volume rename replaces the file in one step). A crash at any point leaves either the
//! old or the new complete file, never a partial one.

use serde_json::Value;
use std::fs::{self, File};
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

const MAIN: &str = "nexdo-data.json";
const BACKUP: &str = "nexdo-data.json.bak";
const TEMP: &str = "nexdo-data.json.tmp";
/// Refuse absurd writes so a frontend bug cannot fill the disk.
const MAX_BYTES: usize = 64 * 1024 * 1024;

pub struct DataFiles {
    dir: PathBuf,
    /// Serializes writes, quarantines and backups against each other.
    lock: Mutex<()>,
}

impl DataFiles {
    pub fn new(dir: PathBuf) -> Self {
        Self { dir, lock: Mutex::new(()) }
    }

    pub fn main_path(&self) -> PathBuf {
        self.dir.join(MAIN)
    }

    /// Reads the main file or the backup of the previous save. `None` if it does not exist.
    pub fn read(&self, which: &str) -> Result<Option<String>, String> {
        let path = match which {
            "main" => self.dir.join(MAIN),
            "backup" => self.dir.join(BACKUP),
            _ => return Err("Unknown data file.".to_string()),
        };
        match fs::read_to_string(&path) {
            Ok(text) => Ok(Some(text)),
            Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
            Err(e) => Err(format!("Could not read {}: {e}", path.display())),
        }
    }

    /// Atomically replaces the main file. The previous version becomes the backup.
    pub fn write(&self, contents: &str) -> Result<(), String> {
        if contents.len() > MAX_BYTES {
            return Err("The data is too large to save.".to_string());
        }
        // Only a Nexdo document may be written; anything else would make the file unreadable.
        let parsed: Value =
            serde_json::from_str(contents).map_err(|e| format!("Refused to save invalid JSON: {e}"))?;
        if parsed.get("format").and_then(Value::as_str) != Some("nexdo") {
            return Err("Refused to save: not a Nexdo document.".to_string());
        }

        let _guard = self.lock.lock().map_err(|_| "The data file is busy.".to_string())?;
        fs::create_dir_all(&self.dir).map_err(|e| e.to_string())?;
        let main = self.dir.join(MAIN);
        let temp = self.dir.join(TEMP);

        write_synced(&temp, contents)?;
        if main.exists() {
            fs::copy(&main, self.dir.join(BACKUP))
                .map_err(|e| format!("Could not keep the previous version: {e}"))?;
        }
        fs::rename(&temp, &main).map_err(|e| format!("Could not replace the data file: {e}"))?;
        Ok(())
    }

    /// Moves an unreadable main file aside (never deletes it) and returns where it went.
    pub fn quarantine(&self) -> Result<String, String> {
        let _guard = self.lock.lock().map_err(|_| "The data file is busy.".to_string())?;
        let dest = self.dir.join(format!("nexdo-data.unreadable-{}.json", millis()?));
        fs::rename(self.dir.join(MAIN), &dest).map_err(|e| e.to_string())?;
        Ok(dest.to_string_lossy().into_owned())
    }

    /// Copies the current file into `backups/` and returns the copy's path.
    pub fn backup(&self) -> Result<String, String> {
        let _guard = self.lock.lock().map_err(|_| "The data file is busy.".to_string())?;
        let dir = self.dir.join("backups");
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let dest = dir.join(format!("nexdo-{}.json", millis()?));
        fs::copy(self.dir.join(MAIN), &dest).map_err(|e| format!("The backup failed: {e}"))?;
        Ok(dest.to_string_lossy().into_owned())
    }
}

fn write_synced(path: &Path, contents: &str) -> Result<(), String> {
    let mut file = File::create(path).map_err(|e| format!("Could not write the data file: {e}"))?;
    file.write_all(contents.as_bytes())
        .and_then(|()| file.sync_all())
        .map_err(|e| format!("Could not write the data file: {e}"))
}

fn millis() -> Result<u128, String> {
    Ok(SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_millis())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("nexdo-store-test-{name}-{}", millis().unwrap()));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    const DOC_A: &str = r#"{"format":"nexdo","version":1,"n":1}"#;
    const DOC_B: &str = r#"{"format":"nexdo","version":1,"n":2}"#;

    #[test]
    fn writes_and_keeps_the_previous_version_as_backup() {
        let files = DataFiles::new(temp_dir("write"));
        assert_eq!(files.read("main").unwrap(), None);
        files.write(DOC_A).unwrap();
        files.write(DOC_B).unwrap();
        assert_eq!(files.read("main").unwrap().as_deref(), Some(DOC_B));
        assert_eq!(files.read("backup").unwrap().as_deref(), Some(DOC_A));
        assert!(!files.dir.join(TEMP).exists());
    }

    #[test]
    fn refuses_content_that_is_not_a_nexdo_document() {
        let files = DataFiles::new(temp_dir("refuse"));
        files.write(DOC_A).unwrap();
        assert!(files.write("not json").is_err());
        assert!(files.write(r#"{"format":"other"}"#).is_err());
        assert_eq!(files.read("main").unwrap().as_deref(), Some(DOC_A));
    }

    #[test]
    fn quarantine_moves_the_main_file_aside() {
        let files = DataFiles::new(temp_dir("quarantine"));
        files.write(DOC_A).unwrap();
        let moved = files.quarantine().unwrap();
        assert_eq!(files.read("main").unwrap(), None);
        assert_eq!(fs::read_to_string(moved).unwrap(), DOC_A);
    }
}
