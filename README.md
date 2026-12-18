<div align="center">

<img src="src-tauri/icons/icon.png" alt="Nexdo" width="128" />

# Nexdo

**Your Next Move, Made Simple.**

An offline-first to-do list, daily planner and calendar for Windows 11.

[![License: MIT](https://img.shields.io/badge/license-MIT-8b5cf6)](LICENSE)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078d4)
![Built with Tauri](https://img.shields.io/badge/built%20with-Tauri%202-24c8db)

[Features](#features) · [Install](#install) · [Your data](#your-data) · [Known limitations](#known-limitations) · [Build from source](#build-from-source) · [Tiếng Việt](#tiếng-việt)

</div>

---

Nexdo keeps your tasks, plans and calendar in one place on your own computer. There is no account,
no cloud and no tracking: everything is saved in one JSON file on your computer.

## Features

**Tasks**

- Title, notes, priority, category, project, due date with an all-day, start-time or
  start-and-end-time mode, reminders, recurrence and subtasks.
- A status workflow: To do → In progress → In review → Testing → Done, plus Cancelled.
- Task details for assignments and exams, with their own deadline and progress.
- Attachments: files copied into the app, or links to a web page, file or folder on your computer.
- Inbox, Today, Upcoming, All and Completed lists, with search, sort, filters and bulk actions.
- Trash for deleted tasks, with restore. Permanent deletion also removes the task's attachments.
- Quick Add: `Ctrl+N` inside the app, or `Ctrl+Alt+N` from anywhere in Windows.

**Planning**

- **My Day**: pick what you will do today.
- **Calendar** in month, week and day views. Drag a task to another day, right-click it for quick
  actions, or scroll the mouse wheel to move between months, weeks or days.
- **Focus timer** (Pomodoro), which can be linked to a task.
- **Statistics**: completed tasks, focus time and progress per project.

**Desktop**

- Windows notifications for reminders, a tray icon, start at sign-in and a single running instance.
- Light and dark themes and accent colours.
- Vietnamese, English and Simplified Chinese.

## Install

1. Download `Nexdo_x.y.z_x64-setup.exe` from the latest release and run it.
2. It installs for your Windows user only and does not need administrator rights.
3. The installer is **not code-signed**, so Windows SmartScreen may warn you. Choose
   **More info → Run anyway** if you trust the download.

Nexdo uses Microsoft Edge WebView2. It is part of Windows 11; on older systems the installer
downloads it.

## Your data

Everything is saved in `%APPDATA%\com.nexdo.app\nexdo-data.json`. **Settings → Data** shows the path,
opens the folder and can create a backup copy. Every save keeps the previous version as a `.bak`
file, and Nexdo uses it if the main file is damaged. Attachments are stored in the `attachments`
folder next to the data file. Nexdo does not send your data anywhere.

## Known limitations

- Reminders fire only while Nexdo is running. Closing the window keeps it running in the tray.
- Restoring from a backup and importing data are not available yet.
- Clicking a notification does not open the task.
- Windows only.

## Build from source

**Requirements:** Windows 10 or 11, [Node.js](https://nodejs.org/) 20+, [pnpm](https://pnpm.io),
[Rust](https://rustup.rs/) (stable, MSVC) and the
[Tauri prerequisites for Windows](https://tauri.app/start/prerequisites/).

```powershell
git clone https://github.com/dangkhoa2004/Nexdo.git
cd Nexdo
pnpm install
pnpm tauri dev      # run the app with hot reload
pnpm tauri build    # build the installers in src-tauri\target\release\bundle
```

Checks:

```powershell
pnpm typecheck
pnpm lint
pnpm test
cd src-tauri; cargo test
```

## Tech stack

| Layer     | Tools                                                                        |
| --------- | ---------------------------------------------------------------------------- |
| Desktop   | Tauri 2, Rust                                                                |
| Interface | React, TypeScript (strict), Vite, Tailwind CSS 4, Radix UI, Lucide, Recharts |
| State     | TanStack Query, Zustand, React Router, React Hook Form, Zod                  |
| Dates     | date-fns, `Intl`                                                             |
| Tests     | Vitest, Testing Library, `cargo test`                                        |

## Project layout

```
src/            React UI: app, components, features, domain, infrastructure, i18n
src-tauri/      Rust backend (Tauri app)
scripts/        build helper (android-fast.mjs)
```

## License

[MIT](LICENSE) © 2026 Cao Đăng Khoa

---

## Tiếng Việt

**Nexdo — Bước tiếp theo, đơn giản hơn.**

Nexdo là ứng dụng quản lý công việc, lập kế hoạch trong ngày và lịch cho Windows 11, chạy hoàn toàn
trên máy của bạn: không cần tài khoản, không đồng bộ đám mây, không thu thập dữ liệu.

- Công việc có độ ưu tiên, loại, dự án, hạn chót, giờ bắt đầu/kết thúc, nhắc nhở, lặp lại, việc con,
  chi tiết bài tập/kiểm tra và tệp đính kèm hoặc đường dẫn.
- Ngày của tôi, lịch tháng/tuần/ngày (kéo thả, chuột phải, lăn chuột để chuyển trang), hẹn giờ tập
  trung và thống kê.
- Giao diện tiếng Việt, tiếng Anh và tiếng Trung; chủ đề sáng/tối.

**Cài đặt:** tải `Nexdo_x.y.z_x64-setup.exe` ở mục Releases và chạy. Bộ cài chưa được ký số nên
Windows có thể cảnh báo: chọn **More info → Run anyway**. Dữ liệu nằm ở
`%APPDATA%\com.nexdo.app\nexdo-data.json`. Xem [Build from source](#build-from-source) để build từ mã nguồn.
