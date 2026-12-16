import { DEFAULT_SETTINGS, type AppSettings } from "@/domain/types";
import type { DataStore } from "../storage/data-store";

/**
 * Settings live in the data file's `settings` object, one entry per setting name. Unknown names
 * are ignored and missing ones fall back to the defaults, so an older or hand-edited file never
 * breaks startup.
 */
export class SettingsRepository {
  constructor(private readonly store: DataStore) {}

  load(): Promise<AppSettings> {
    return Promise.resolve(
      this.store.read((doc) => {
        const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
        for (const [name, value] of Object.entries(doc.settings)) {
          if (name in DEFAULT_SETTINGS && value !== undefined) merged[name] = value;
        }
        return merged as unknown as AppSettings;
      }),
    );
  }

  async save(patch: Partial<AppSettings>): Promise<void> {
    if (Object.keys(patch).length === 0) return;
    await this.store.mutate((doc) => {
      Object.assign(doc.settings, patch);
    });
  }

  /** Key/value storage for internal state such as the focus timer. */
  getRaw(key: string): Promise<string | null> {
    return Promise.resolve(this.store.read((doc) => doc.state[key] ?? null));
  }

  async setRaw(key: string, value: string | null): Promise<void> {
    await this.store.mutate((doc) => {
      if (value === null) {
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- removing one state key
        delete doc.state[key];
      } else {
        doc.state[key] = value;
      }
    });
  }

  /** Updates a state value within the same serialized storage transaction. */
  async updateRaw(key: string, update: (previous: string | null) => string): Promise<void> {
    await this.store.mutate((doc) => {
      doc.state[key] = update(doc.state[key] ?? null);
    });
  }
}
