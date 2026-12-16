# Development plan

Phases followed from the master spec. Status is tracked in [PROGRESS.md](PROGRESS.md).

1. **Discovery.** Confirm the stack, decide deviations (see ARCHITECTURE.md), note the design reference limitation (see DESIGN_SYSTEM.md).
2. **Foundation.** Vite + React + TypeScript strict, Tailwind 4, ESLint, Prettier, Vitest, Tauri 2 scaffold, icons.
3. **Design system.** Theme tokens, primitives, title bar, sidebar, app shell.
4. **Data storage.** JSON document and validation, atomic Rust file commands, repositories. (Originally SQLite; replaced by a JSON file.)
5. **Core tasks.** Task CRUD, validation, statuses, lists, detail panel, Quick Add.
6. **Productivity.** Recurrence, reminders, My Day, projects, calendar, focus, statistics, dashboard.
7. **Windows integration.** Tray, close-to-tray, single instance, notifications, autostart, global shortcut, window state.
8. **Quality.** Domain and repository tests, UI tests, lint, typecheck, production build.
9. **Release.** Tauri installer build, documentation, honest limitations list.
