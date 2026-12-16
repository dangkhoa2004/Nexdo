# Testing

## Commands

```powershell
npm run typecheck   # tsc --noEmit (strict)
npm run lint        # eslint (typescript-eslint strict type-checked)
npm test            # vitest run
npm run build       # tsc -b && vite build
npm run tauri build # Windows installers (requires Rust toolchain and WebView2)
```

## Test layout

- `tests/domain/` — recurrence, task rules, focus timer and My Day logic.
- `tests/integration/repositories.test.ts` — the JSON data store and repositories against an in-memory data file: reload from file, failed saves leave data unchanged, concurrent changes, recovery from the backup, refusing a newer or damaged file; CRUD, validation, project references and task deletion, project deletion policy, recurrence advance/end/re-anchor/subtask reset, reminder de-duplication, My Day scope, settings persistence, focus totals, statistics.
- `tests/ui/app.test.tsx` — renders the real router and providers against an in-memory data file: quick add, stored tasks appearing in a list, sidebar navigation.

## Not covered by automated tests

- Native Windows behavior: tray menu, close-to-tray, global shortcut, notifications, autostart, window controls. These require a manual run of the installed app.
- Visual design fidelity and accessibility contrast.
- Installer install/uninstall on a clean machine.

The Rust file layer has its own tests (`cd src-tauri; cargo test`): atomic write with backup, refusing non-Nexdo content, quarantine.
