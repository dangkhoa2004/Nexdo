import { DataStore, type DataFile } from "@/infrastructure/storage/data-store";
import { parseDocument, type NexdoDocument } from "@/infrastructure/storage/document";

/**
 * In-memory stand-in for the Tauri data file, with the same contract: a write replaces the main
 * contents and keeps the previous ones as the backup; quarantine moves the main file aside.
 */
export class MemoryDataFile implements DataFile {
  main: string | null = null;
  backup: string | null = null;
  quarantined: string[] = [];
  writes = 0;
  /** Makes the next write fail, like a full disk or a locked file. */
  failNextWrite = false;

  read(which: "main" | "backup"): Promise<string | null> {
    return Promise.resolve(which === "main" ? this.main : this.backup);
  }

  write(contents: string): Promise<void> {
    if (this.failNextWrite) {
      this.failNextWrite = false;
      return Promise.reject(new Error("disk full"));
    }
    this.writes += 1;
    if (this.main !== null) this.backup = this.main;
    this.main = contents;
    return Promise.resolve();
  }

  quarantine(): Promise<string> {
    this.quarantined.push(this.main ?? "");
    this.main = null;
    return Promise.resolve("nexdo-data.unreadable-test.json");
  }

  /** The saved document, parsed. */
  saved(): NexdoDocument {
    if (this.main === null) throw new Error("Nothing has been saved.");
    return parseDocument(this.main);
  }
}

export async function openMemoryStore(
  file: MemoryDataFile = new MemoryDataFile(),
  now?: () => Date,
): Promise<{ file: MemoryDataFile; store: DataStore }> {
  const { store } = await DataStore.open(file, now);
  return { file, store };
}
