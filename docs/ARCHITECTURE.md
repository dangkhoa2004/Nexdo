# Architecture

Nexdo is a Windows 11 desktop app built with Tauri 2. The UI is React + TypeScript running in WebView2; the native layer is a small Rust crate that owns the JSON data file and the Windows integrations.

## Layers

```
src/domain            Pure rules: validation (zod), recurrence, focus timer, My Day partitioning,
                      calendar-date helpers. No React, no I/O. Covered by unit tests.
src/infrastructure    JSON data store, repositories over it, Tauri adapters.
src/app               Providers, router, repo context, app bootstrap.
src/hooks             TanStack Query hooks and domain invalidation.
src/features          Page-level feature modules (tasks, my-day, calendar, projects, focus,
                      statistics, dashboard, settings, reminders).
src/components        Design-system primitives and app layout (title bar, sidebar, shell).
src/stores            Zustand stores for small client-only UI state.
src-tauri/src         Rust: data file commands, window/tray, global shortcut, single instance.
```

Dependency direction: features -> hooks -> infrastructure -> domain. Domain modules import nothing from React or Tauri.

## Data path

1. A component calls a hook (`useTasks`, `useTaskMutations`, ...).
2. The hook calls a repository method through `useRepos()` (the `RepoContext`).
3. Repositories read the in-memory document of the `DataStore`, or change it with `mutate()`, which applies the change to a copy and keeps it only once it is saved.
4. In the app, `TauriDataFile` sends the whole document to the Rust command `data_write`.
5. Rust writes it atomically (temp file, flush, previous version kept as `.bak`, rename). See [DATA_STORAGE.md](DATA_STORAGE.md).
6. Mutations invalidate the affected TanStack Query domains (`tasks`, `projects`, `myDay`, `stats`, `focus`, `settings`).

Tests use the same repositories against an in-memory data file (`tests/support/memory-data-file.ts`), so the data logic is tested without a Tauri runtime.

## Deviations from the master spec (and why)

- **JSON file instead of SQLite.** The spec suggested SQLite; at the owner's request all data is stored in one JSON file. Each change is all-or-nothing (applied to a copy, kept only after the file is saved), so multi-step operations such as completing a recurring task stay consistent without transactions. Trade-off: every save rewrites the whole file, which is fine for personal task volumes (thousands of tasks) but would not scale to very large data sets.
- **No `tauri-plugin-store` or `tauri-plugin-fs`.** Settings live in the same file, and the frontend gets no filesystem access: five narrow Rust commands own the path.
- **Close-to-tray and minimize-to-tray are in Rust.** Window behavior is set through `set_window_behavior` and applied in the window event handler.

## Native integrations

| Feature            | Implementation                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| Window chrome      | `decorations: false`; custom title bar with min/max/close (`TitleBar.tsx`)                             |
| Tray               | `tray-icon` feature; menu with Show, Quick add, Quit (`window.rs`)                                     |
| Single instance    | `tauri-plugin-single-instance` focuses the existing window                                             |
| Notifications      | `tauri-plugin-notification`, called from the reminder scheduler                                        |
| Start at sign-in   | `tauri-plugin-autostart` (LaunchAgent with `--minimized`)                                              |
| Quick Add shortcut | `tauri-plugin-global-shortcut`, `CommandOrControl+Alt+N`; registration failure is reported in Settings |
| Window state       | `tauri-plugin-window-state`                                                                            |

## Security posture

- CSP is `default-src 'self'` with `connect-src 'self' ipc:`; no remote scripts or APIs.
- Capabilities (`src-tauri/capabilities/default.json`) allow only the window controls, notifications and autostart commands. The frontend has no filesystem access.
- No telemetry, no network calls, no secrets in the repository.
