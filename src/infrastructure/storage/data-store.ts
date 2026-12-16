import {
  DataFileError,
  NewerDataFileError,
  emptyDocument,
  parseDocument,
  serializeDocument,
  type NexdoDocument,
} from "./document";

/**
 * Where the document lives. The app uses the Tauri backend (an atomic file write that keeps the
 * previous version as a backup); tests use memory.
 */
export interface DataFile {
  /** The current file, or the backup of the previous save. null when it does not exist. */
  read(which: "main" | "backup"): Promise<string | null>;
  /** Replaces the file atomically; the previous contents become the backup. */
  write(contents: string): Promise<void>;
  /** Moves an unreadable main file aside, so recovery never overwrites it. Returns its new name. */
  quarantine(): Promise<string>;
}

/** A save failed. The in-memory data was not changed, so the app and the file still agree. */
export class StorageError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "StorageError";
  }
}

export interface OpenResult {
  store: DataStore;
  /** Set when the main file was unreadable and the backup was used instead. */
  recoveredFrom: string | null;
}

/**
 * Holds the document in memory and persists every change as one atomic file write.
 *
 * - `read` sees the last saved state.
 * - `mutate` runs on a copy. If the callback throws (validation, missing item), nothing changes.
 *   If the write fails, nothing changes either: memory is only replaced after the file is saved.
 * - Mutations run one at a time in call order, so each one sees the result of the previous one.
 */
export class DataStore {
  private doc: NexdoDocument;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly file: DataFile,
    initial: NexdoDocument,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.doc = initial;
  }

  /**
   * Loads the document. A missing file starts an empty one. An unreadable file is moved aside and
   * the backup of the previous save is used; if that fails too, opening stops with an error and
   * neither file is touched. A file from a newer Nexdo is never modified.
   */
  static async open(file: DataFile, now: () => Date = () => new Date()): Promise<OpenResult> {
    const main = await file.read("main");
    if (main === null) {
      const store = new DataStore(file, emptyDocument(now()), now);
      await store.mutate(() => undefined); // create the file right away
      return { store, recoveredFrom: null };
    }
    try {
      return { store: new DataStore(file, parseDocument(main), now), recoveredFrom: null };
    } catch (mainError) {
      if (mainError instanceof NewerDataFileError || !(mainError instanceof DataFileError)) {
        throw mainError;
      }
      const backup = await file.read("backup");
      let recovered: NexdoDocument;
      try {
        if (backup === null) throw mainError;
        recovered = parseDocument(backup);
      } catch {
        throw new DataFileError(
          `${mainError.message} No usable backup was found. Your data file was not changed.`,
        );
      }
      const movedTo = await file.quarantine();
      const store = new DataStore(file, recovered, now);
      await store.mutate(() => undefined);
      return { store, recoveredFrom: movedTo };
    }
  }

  read<T>(fn: (doc: Readonly<NexdoDocument>) => T): T {
    return fn(this.doc);
  }

  mutate<T>(fn: (draft: NexdoDocument) => T): Promise<T> {
    const run = async (): Promise<T> => {
      const draft = structuredClone(this.doc);
      const result = fn(draft);
      draft.savedAt = this.now().toISOString();
      try {
        await this.file.write(serializeDocument(draft));
      } catch (cause) {
        const detail = cause instanceof Error ? cause.message : String(cause);
        throw new StorageError(`Could not save your data: ${detail}`, cause);
      }
      this.doc = draft;
      return result;
    };
    // Chain after the previous mutation whether it succeeded or failed.
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }
}
