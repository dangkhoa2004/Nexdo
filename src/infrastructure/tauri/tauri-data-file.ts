import { invoke } from "@tauri-apps/api/core";
import type { DataFile } from "../storage/data-store";

/**
 * The data file through the Rust backend (`data_*` commands). The backend owns the path (the
 * app data folder) and writes atomically: temp file, flush to disk, previous version kept as the
 * backup, then rename over the main file.
 */
export class TauriDataFile implements DataFile {
  read(which: "main" | "backup"): Promise<string | null> {
    return invoke<string | null>("data_read", { which });
  }

  async write(contents: string): Promise<void> {
    await invoke("data_write", { contents });
  }

  quarantine(): Promise<string> {
    return invoke<string>("data_quarantine");
  }
}
