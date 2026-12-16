import { DataStore, type DataFile } from "./storage/data-store";
import { DOCUMENT_VERSION } from "./storage/document";
import { FocusRepository } from "./repositories/focus-repository";
import { MyDayRepository } from "./repositories/my-day-repository";
import { ProfileRepository } from "./repositories/profile-repository";
import { ProjectRepository } from "./repositories/project-repository";
import { SettingsRepository } from "./repositories/settings-repository";
import { StatsRepository } from "./repositories/stats-repository";
import { TaskRepository } from "./repositories/task-repository";
import { TauriDataFile } from "./tauri/tauri-data-file";
import { isTauriHost } from "./tauri/platform";
import { attachmentFiles } from "./tauri/attachment-files";

export interface Repositories {
  tasks: TaskRepository;
  projects: ProjectRepository;
  myDay: MyDayRepository;
  settings: SettingsRepository;
  focus: FocusRepository;
  stats: StatsRepository;
  profile: ProfileRepository;
}

/** Builds every repository over one data store. Used by the app and by tests. */
export function createRepositories(
  store: DataStore,
  now: () => Date = () => new Date(),
): Repositories {
  return {
    tasks: new TaskRepository(store, now),
    projects: new ProjectRepository(store, now),
    myDay: new MyDayRepository(store, now),
    settings: new SettingsRepository(store),
    focus: new FocusRepository(store),
    stats: new StatsRepository(store),
    profile: new ProfileRepository(store, now),
  };
}

export interface BootResult {
  repos: Repositories;
  /** Version of the data file format in use. */
  formatVersion: number;
  /** Set when the data file was unreadable and the previous save was restored instead. */
  recoveredFrom: string | null;
}

/** Opens the JSON data file (creating it on first run) and prepares the repositories. */
export async function bootStorage(file: DataFile | null = null): Promise<BootResult> {
  let source = file;
  if (source === null) {
    if (!isTauriHost()) {
      throw new Error(
        "Nexdo must run inside the desktop app. Open it with `npm run tauri dev`, not in a browser tab.",
      );
    }
    source = new TauriDataFile();
  }
  const { store, recoveredFrom } = await DataStore.open(source);
  const repos = createRepositories(store);
  await repos.tasks.recalculateReminders();
  await repos.tasks.repairCompletionLog();
  // Remove copies of files whose task was deleted. Skipped after a recovery, when the restored
  // (older) data may not list files that the lost newer data still referred to.
  if (file === null && recoveredFrom === null) {
    void attachmentFiles.prune(repos.tasks.attachmentFiles()).catch(() => undefined);
  }
  return { repos, formatVersion: DOCUMENT_VERSION, recoveredFrom };
}
