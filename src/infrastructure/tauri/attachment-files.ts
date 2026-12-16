import { invoke } from "@tauri-apps/api/core";
import { isTauriHost } from "./platform";

/** Stored copies of attached files. Names are always `attachmentFileName()` results. */
export interface AttachmentFiles {
  write(file: string, bytes: Uint8Array): Promise<void>;
  read(file: string): Promise<Uint8Array>;
  /** Opens the file with its default Windows program. */
  open(file: string): Promise<void>;
  remove(file: string): Promise<void>;
  /** Shows the stored copy selected in Explorer. */
  reveal(file: string): Promise<void>;
  /** Opens a link: a web address in the browser, a file or folder on this computer. */
  openLink(target: string): Promise<void>;
  /** Shows a linked file or folder in Explorer. */
  revealLink(target: string): Promise<void>;
  /** Deletes stored files that are not listed in `keep`. */
  prune(keep: readonly string[]): Promise<void>;
}

const tauriFiles: AttachmentFiles = {
  async write(file, bytes) {
    await invoke("attachment_write", bytes, { headers: { "x-file": file } });
  },
  async read(file) {
    const data = await invoke<ArrayBuffer>("attachment_read", { file });
    return new Uint8Array(data);
  },
  async open(file) {
    await invoke("attachment_open", { file });
  },
  async remove(file) {
    await invoke("attachment_delete", { file });
  },
  async reveal(file) {
    await invoke("attachment_reveal", { file });
  },
  async openLink(target) {
    await invoke("open_link", { target });
  },
  async revealLink(target) {
    await invoke("reveal_link", { target });
  },
  async prune(keep) {
    await invoke("attachment_prune", { keep });
  },
};

/** Keeps files in memory: used by tests and when the UI runs outside the desktop app. */
export function memoryAttachmentFiles(): AttachmentFiles {
  const files = new Map<string, Uint8Array>();
  return {
    write(file, bytes) {
      files.set(file, bytes);
      return Promise.resolve();
    },
    read(file) {
      const bytes = files.get(file);
      return bytes
        ? Promise.resolve(bytes)
        : Promise.reject(new Error("The attached file is missing."));
    },
    open() {
      return Promise.resolve();
    },
    remove(file) {
      files.delete(file);
      return Promise.resolve();
    },
    reveal() {
      return Promise.resolve();
    },
    openLink() {
      return Promise.resolve();
    },
    revealLink() {
      return Promise.resolve();
    },
    prune(keep) {
      for (const name of [...files.keys()]) if (!keep.includes(name)) files.delete(name);
      return Promise.resolve();
    },
  };
}

export const attachmentFiles: AttachmentFiles = isTauriHost()
  ? tauriFiles
  : memoryAttachmentFiles();
