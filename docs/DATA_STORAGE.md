# Data storage

Nexdo keeps all user and app data in a single JSON file on this device. There is no database and no network sync.

## Where the file is

`%APPDATA%\com.nexdo.app\nexdo-data.json` (the Tauri app data folder). Settings → Data shows the full path.

| File                              | Purpose                                                        |
| --------------------------------- | -------------------------------------------------------------- |
| `nexdo-data.json`                 | The data                                                       |
| `nexdo-data.json.bak`             | The previous save, kept automatically on every write           |
| `nexdo-data.json.tmp`             | Short-lived temp file used during a write                      |
| `nexdo-data.unreadable-<ms>.json` | An unreadable file moved aside during recovery (never deleted) |
| `backups/nexdo-<ms>.json`         | Copies made with Settings → Data → Create backup now           |

Earlier builds stored data in `nexdo.db` (SQLite). That file is not read, migrated or deleted by this version.

## Document shape (format version 1)

```jsonc
{
  "format": "nexdo",
  "version": 1,
  "savedAt": "2026-03-10T02:30:00.000Z",
  "profile": { "name": "Khoa", "birthDate": "2004-05-20" } | null,
  "projects": [{ "id", "name", "description", "color", "icon", "archived", "sortOrder", "createdAt", "updatedAt" }],
  "tasks": [{
    "id", "title", "description", "status", "priority", "projectId",
    "dueDate", "dueTime", "endTime", "category", "startDate",
    "recurrence": { "frequency", "interval", "weekdays", "endDate", "anchorDate" } | null,
    "reminder": { "offsetMinutes", "fireAt", "firedAt" } | null,
    "occurrenceCount", "sortOrder", "createdAt", "updatedAt", "completedAt",
    "tags": ["..."],
    "subtasks": [{ "id", "title", "completed", "sortOrder", "createdAt", "updatedAt" }],
    "details": [{ "id", "kind", "title", "content", "dueDate", "status", "sortOrder", "createdAt", "updatedAt" }],
    "attachments": [{ "id", "name", "file", "mime", "size", "createdAt" }]
  }],
  "myDay": [{ "taskId", "day", "sortOrder", "addedAt" }],
  "focusSessions": [{ "id", "kind", "plannedMs", "elapsedMs", "outcome", "taskId", "startedAt", "endedAt", "localDay" }],
  "completions": [{ "id", "taskId", "completedAt", "projectId", "localDay" }],
  "settings": { "theme": "dark", "accent": "lavender", "...": "..." },
  "state": { "focus.timer": "<json string>" }
}
```

`profile` is filled in by first-run setup and can be changed in Settings → Profile. Files saved before it existed open with `profile: null`, which shows the setup screen once.

Conventions: calendar dates are local `YYYY-MM-DD`, times `HH:mm`, instants UTC ISO strings. Status is one of `todo`, `in_progress`, `in_review`, `testing`, `completed`, `cancelled`.

The file is validated with zod when it is opened (`src/infrastructure/storage/document.ts`). A file with a wrong shape or value is treated as unreadable rather than loaded half-broken.

## Integrity rules (enforced in the repositories)

- A task's `projectId` must name an existing project (or be null for the Inbox).
- Deleting a project moves its tasks to the Inbox.
- Deleting a task removes its subtasks, tags, reminder, rule and My Day entries. Its completion history and focus sessions are kept with `taskId: null`.
- `endTime` and `category` were added after the first JSON release without a format bump: files without them open with `endTime: null` and `category: "other"`. `details` and `attachments` were added the same way and default to empty lists.

## Attachments

- Attached files are copied into `%APPDATA%\com.nexdo.app\attachments`, named `<attachment id>.<extension>`; the JSON file only stores the record (original name, stored name, type, size).
- The frontend never sees a path. The Rust commands (`attachment_write/read/open/delete/prune`, `src-tauri/src/attachments.rs`) accept only stored names that match `<uuid>` or `<uuid>.<ext>`, so they cannot reach any other file. Files are written to a temporary name and renamed into place; the limit is 50 MB per file.
- Removing an attachment deletes its record, then its file. Files left behind (for example by deleting a task) are removed at the next start, except when the data file was just restored from a backup.
- Opening an attachment hands it to the default Windows program for its type.
- Links are records with `link` set (web address or full path) and an empty `file`; nothing is copied and they are never pruned. Older records open with `link: null`. `open_link` / `reveal_link` (`src-tauri/src/shell.rs`) only open http/https addresses or existing absolute paths, and show runnable files in Explorer instead of starting them.
- Tags are unique per task ignoring case and reuse the spelling already in use on other tasks.
- `completions` is append-only and drives statistics, so history survives reopening, recurrence and deletion.

## How writes stay safe

`DataStore` (`src/infrastructure/storage/data-store.ts`) holds the document in memory:

1. Each change runs on a copy of the document. If it throws (validation, missing item, invalid status change), nothing changes and nothing is written.
2. The copy is written to disk. Only after the write succeeds does it replace the in-memory document. A failed write (full disk, locked file) leaves the app and the file in agreement and shows the error.
3. Changes run one at a time in call order, so concurrent edits never overwrite each other.

The Rust side (`src-tauri/src/store.rs`) makes each write atomic: write `nexdo-data.json.tmp`, flush it to disk, copy the current file to `.bak`, then rename the temp file over the main file. A crash leaves either the old or the new complete file. Rust also refuses content that is not a Nexdo JSON document, and caps the size at 64 MB.

## Opening and recovery

- No file: an empty document is created.
- File unreadable (bad JSON, wrong shape): it is moved aside as `nexdo-data.unreadable-<ms>.json`, the `.bak` from the previous save is loaded, and the app shows a notice. If the backup is unusable too, the app stops with an error and neither file is changed.
- File from a newer Nexdo (`version` higher than this build supports): the app refuses to open it and changes nothing, so an older build can never downgrade the data.

## Changing the format

Bump `DOCUMENT_VERSION` in `document.ts`, add an upgrade step in `upgrade()` that converts the previous version, update the zod schema and this page, and add a test that opens a file in the old format.

## Frontend access

The webview has no filesystem access. It can only call the `data_read`, `data_write`, `data_quarantine`, `data_backup` and `data_location` commands, and the path is fixed by the Rust side.
