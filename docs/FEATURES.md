# Features

## Tasks

- Create (title required, 1–200 characters), edit, duplicate, move to Trash with confirmation.
- Trash keeps deleted tasks and their subtasks, details and attachments until they are restored or permanently deleted. Restoring a task whose project was deleted moves it to the Inbox. My Day membership is cleared when a task is deleted.
- Fields: description, status, priority (none, low, medium, high, urgent), project, category, due date and time, start date, reminder, recurrence, subtasks.
- Time on the due date: all day, a start time only, or a start and an end time (the end must be after the start). A task with an end time becomes overdue when the end passes. Reminders count from the start time.
- Category instead of typed tags: Work, Study, Finance, Health, Home, Shopping, Social or Other, picked from icons in the task form and shown as that icon in lists and the calendar. Tags saved by earlier versions are kept in the data file and still match in search, but are no longer shown or edited.
- Statuses follow a workflow, each shown as a colored badge with a progress ring: **Todo** (empty), **In Progress** (¼), **In Review** (½), **Testing** (¾), **Done** (check). **Cancelled** sits outside the workflow. Todo, In Progress, In Review and Testing are "open": they can be overdue, fire reminders and count as pending.
- Status transitions are enforced (see `task-rules.ts`): open statuses move freely between each other and to Done or Cancelled; Done can be reopened into any open status; Cancelled reopens as Todo.
- Lists: Inbox, Today, Upcoming (grouped by due date), All, Completed, and per project. Search, open/completed/all filter, sort (manual, due, priority, created, title), bulk complete, move, delete.
- Quick Add: Ctrl+N inside the app, or the global shortcut Ctrl+Alt+N (if Windows allows registration; the result is shown in Settings).

## Recurrence

- Daily, every N days, weekly (chosen weekdays), weekdays, monthly, and custom (every N days). Optional end date.
- One record per recurring task. Completing an occurrence advances the due date to the next occurrence after the later of the completed date and today, so missed occurrences are skipped rather than queued. Future occurrences are shown on the calendar without being stored.
- Monthly rules return to the anchor day (e.g. 31st) when a month has enough days, and clamp to month end otherwise.
- Editing the rule re-anchors it to the saved due date.
- Subtasks reset when an occurrence is completed.
- **Task details**: a section in the details panel for information that belongs to the task. Each entry has a kind (Information, Note, Assignment, Exam), a title and optional text. Assignments and exams also have a deadline and a progress status (Not started, In progress, Done), changed in one click on the card; unfinished ones past their deadline are marked overdue. Duplicating a task copies its details with progress reset.
- **Links** in the attachments section: a web address (opens in the default browser) or a full path to a file or folder on this computer (Copy as path works; the file is linked, not copied). Folders open in Explorer, files in their default program; programs and scripts (.exe, .bat, .ps1, .lnk…) are never started and are shown in Explorer instead. Links dragged from a browser are added too. Every linked path and copied file has a Show in folder button.
- Calendar: scrolling the mouse wheel over the calendar goes to the next (down) or previous (up) month, week or day, one page per wheel notch with no delay (a touchpad turns a page per longer swipe); a day list that can still scroll keeps the wheel until its end.
- **Attachments**: images and documents can be attached by choosing files or dropping them on the section (50 MB per file). Images show as thumbnails with an in-app preview; other files open in their default Windows program. Duplicates do not copy attachments.
- Each task row has a round box to mark it done. Lists that support bulk actions also have a square selection box, shown on hover or while any task is selected.
- Settings > Data: "Show in folder" opens Windows Explorer with the data file selected.
- Priorities have their own colors everywhere (flag icon): Low green, Medium blue, High orange, Urgent red.
- Categories include **Travel** (plane icon).
- **Today** lists everything due today on its own (section "Scheduled for today", in time order), next to the tasks picked for My Day. **Upcoming** starts from today.
- Calendar (month, week, day): right-click a task for View details, Mark as done / not done, Duplicate and Delete (with confirmation). In the month and week views a task can be dragged onto another day; it keeps its time, and a start date that would fall after the new due date moves with it.
- Times are entered in 24-hour format with Nexdo's own picker (hour grid, then 5-minute grid, or type "1930" / "19:30" for any minute).
- The details panel slides in from the right and slides back out when closed; the page beside it narrows smoothly.

## Reminders

- Set per task as an offset before the due time (or before start of day for date-only tasks).
- A single timer is armed for the earliest pending reminder (re-checked at least hourly, on window focus, and on task data changes).
- A reminder is marked fired **before** the notification is shown, so it is delivered at most once.
- **Limitation:** reminders fire only while Nexdo is running. With close-to-tray (default) the app keeps running in the tray. Nexdo is not a background service and does not fire reminders after a restart until the app is opened.
- Notifications (reminders and the focus timer) are sent from Rust (`src-tauri/src/notify.rs`) under Nexdo's own app ID, so Windows shows "Nexdo" and its icon in every build, including `tauri dev` and an exe run straight from `target\release`. On first use Nexdo writes its icon to the local app data folder and registers the ID under `HKCU\Software\Classes\AppUserModelId\com.nexdo.app` (display name and icon path only). If that fails, the notification still appears under PowerShell's name.
- Clicking a notification brings the Nexdo window forward; it does not yet open the task.

## Desktop behavior

- Right-click: the browser menu (Back, Refresh, Print, Inspect) never appears. In a text field Nexdo shows its own menu with Cut, Copy, Paste and Select all; elsewhere nothing opens. In development builds, Shift + right-click still opens the browser menu for the inspector.
- Browser shortcuts that would reload, print, search the page or navigate back (F5, Ctrl+R, Ctrl+P, Ctrl+F, Alt+Left/Right) do nothing in release builds.

## My Day

- A per-day list of tasks you intend to do today. Membership is stored per local day, so it resets automatically each day; tasks are never deleted by the reset.
- Unfinished tasks from yesterday are offered for re-adding, not added automatically.
- Overdue, planned (reorderable), and completed sections; due-today suggestions.

## Calendar

- Month, week and day views (`/calendar?view=…&date=…`), Today/previous/next navigation, day agenda, and a new-task dialog prefilled with the day.
- The month view follows Google Calendar: one bordered grid of 4–6 weeks that fills the window, weekday labels inside the first row, centered day numbers ("1 thg 12" style on the first of a month), today in a filled circle, tasks without a time as filled bars in the project color, timed tasks as dot + time + title, and "N more" when a day is full. The week start (Monday or Sunday) comes from Settings.
- All-day tasks carry a calendar icon, timed tasks a clock icon; both show the category icon. In narrow cells the category icon and then the time give way so the title stays readable; the day view and the tooltip show the full time range.
- Previous and next slide the new month, week or day in from the side it comes from (no animation when Windows asks for reduced motion).
- Drag a task onto another day in the month or week view to reschedule it (it keeps its time).

## Projects

- Name, description, color, icon, archive/unarchive. Progress is completed tasks over total tasks.
- Deleting a project moves its tasks to the Inbox; no task is deleted.

## Focus

- Pomodoro-style focus, short break and long break phases with configurable durations.
- Optional link to a task. Timer state persists across restarts (wall-clock time is used to account for time while the app was closed; it is clamped so it can never be negative).
- Completed focus sessions are recorded; abandoned sessions are recorded as such.

## Statistics

- Completed today, last 7 days, this month, and overdue now.
- Completion trend (last 30 days), focus minutes per day, and project progress.
- Completion counts come from a history of finished tasks. Marking a task done adds an entry (from the checkbox, the menu, bulk actions or the form); taking it back out of Done removes that entry, so a box ticked by mistake is not counted. Entries left by older versions for tasks that are not done are removed when the app starts. A finished task that is later deleted still counts, and each finished occurrence of a recurring task counts once.
- **Note:** "this week" is labelled as "last 7 days" because the rolling window is what is implemented.

## Settings

- Appearance: theme (dark/light/system), accent, density, and a snowfall effect over the whole window and Christmas artwork (Santa, a decorated tree, a snowman and a gift box) in the corners behind the content. Both are on by default and can be switched off separately in Settings → Appearance. The artwork is in `src/assets/christmas/` (WebP, transparent); the originals are kept beside it in `src/assets/`. It is drawn on a canvas, never takes mouse input, pauses while the window is hidden and is not shown when Windows asks for reduced motion.
- General: start at sign-in, minimize/close to tray, default start page, language (Follow system, Tiếng Việt, English, 中文), which switches the whole interface at once, Quick Add shortcut status.
- Tasks: default priority, default sort, week start, default reminder offset.
- Focus: durations and notifications.
- First run: a welcome screen asks for your name and date of birth (day/month/year dropdowns; real dates from 1900 to today). The app opens only after it is saved. Edit later in Settings → Profile.
- Window title: `Nexdo | <your name>` in the title bar, taskbar and Alt+Tab. App icon from `Nexdo.png` (the mark, on a transparent background).
- Title bar in the macOS style: red (close), yellow (minimize) and green (maximize/restore) lights on the left, with their symbols on hover and grey while the window is not focused; the title is centred. Dragging the bar moves the window.
- Data: all data in one JSON file (path shown in Settings); create a backup copy; the previous save is kept automatically and restored if the file becomes unreadable. Export, import and restore from a chosen backup are not implemented.
- About: app name, version, MIT license.

## Known gaps

- No data export/import/restore.
- No notification click-through.
- Reminders do not fire when Nexdo is not running.
- No code signing; the installer is unsigned.

## Languages

- Vietnamese, English and Simplified Chinese. The choice lives in Settings > Appearance > Language and on the welcome screen; "Follow system" uses the Windows display language and falls back to English.
- Text lives next to the screen that uses it (`defineMessages` in `src/i18n/core.ts`); the type checker refuses a Vietnamese or Chinese catalog that misses a key from the English one.
- Dates, months and weekdays come from `Intl` for the chosen locale (vi-VN, en-US, zh-CN). Storage and validation errors are written in English in the code and translated where they are shown (`translateError`).
- Not translated: task titles and other text you type, and messages from the operating system (for example a file path in an error).
