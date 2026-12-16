# Progress

## Verified

| Check                    | Result                                                                                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`      | Passes                                                                                                                                                   |
| `npm run lint`           | 0 errors, 18 warnings (React Fast Refresh notices for files that export helpers or message catalogs alongside components, and two hook-dependency notes) |
| `npm test`               | 12 files, 113 tests passing                                                                                                                              |
| `npx tauri build`        | Passes; `Nexdo_0.1.0_x64-setup.exe` (1.72 MiB) and the MSI (2.34 MiB)                                                                                    |
| `cargo test` (src-tauri) | 6 tests passing                                                                                                                                          |

## Implemented

Tasks with a Todo / In Progress / In Review / Testing / Done workflow, subtasks, tags, recurrence, reminders, My Day, projects, calendar (month/week/day), focus timer, statistics, dashboard, settings, tray, close-to-tray, single instance, autostart, Quick Add shortcut, window state, local JSON data file with atomic saves, automatic previous-version backup and recovery, manual backup copies; first-run profile (name, date of birth) and `Nexdo | <name>` window title; app icon from `Nexdo_Icon.png`; interface in Vietnamese, English and Chinese with a language setting; Google Calendar–style month view with slide paging; all-day / start / start–end times; task categories with icons.

## Not implemented or not verified

- Calendar drag-and-drop.
- Data export, import, and restore from a chosen backup.
- Import of data from the earlier SQLite builds (`nexdo.db` is left untouched).
- Notification click-through to the task.
- Reminders while the app is closed.
- Manual verification of tray, shortcut, notifications and autostart in the running app.
- Design fidelity to the Dribbble reference (not accessible during the build).
- Code signing.
- Native-speaker review of the Vietnamese and Chinese text.
- Visual check of the new calendar inside the desktop window (it was checked in a browser preview on sample data).
- Accessibility (WCAG) contrast audit.
- Installer test on a clean machine.

## Cleanup still open

- Warnings: Fast Refresh notices in `providers.tsx`, `AppShell.tsx`, `CalendarPage.tsx`, `ProjectsPage.tsx`, `TaskForm.tsx`; hook dependency notes in `use-focus-timer.ts` (`completeCurrent`) and `MyDayPage.tsx` (`now`).
- Main bundle size: split heavier pages (Recharts) further.
