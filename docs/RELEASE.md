# Release

## Build

```powershell
npm install
npm run tauri build
```

Outputs (under `src-tauri\target\release\bundle\`):

- `nsis\Nexdo_0.1.0_x64-setup.exe` — NSIS installer, per-user install.
  - Opens with a language choice (Tiếng Việt, English, 简体中文); the welcome and finish pages show the Nexdo art on the left, and the other pages a small icon in the header. The Start Menu folder is `Nexdo`.
  - The art lives in `src-tauri/installer/` (BMP, the sizes NSIS and WiX need). To change it, edit and run `python src-tauri/installer/make-art.py` (needs Pillow), then build again.
  - The MSI uses the same art (`wix-dialog.bmp`, `wix-banner.bmp`) and stays in English.
- `msi\Nexdo_0.1.0_x64_en-US.msi` — MSI package.

## Signing

Builds are **not code-signed**. Windows SmartScreen will warn on first run. Signing needs a certificate that is not in this repository; configure it in `tauri.conf.json` (`bundle.windows.certificateThumbprint` or a signing command) before public release.

## Before a public release

- Replace the placeholder license in `tauri.conf.json` and `src/lib/app-info.ts` (currently `UNLICENSED`).
- Verify the installer on a clean Windows 11 machine: install, launch, tray, Quick Add shortcut, notification, uninstall.
- Review the WebView2 bootstrapper setting (`downloadBootstrapper`) for offline installs.

## App icon

The icons in `src-tauri/icons/` are generated from `Nexdo_Icon.png` in the project root. After changing it, run `npx tauri icon Nexdo_Icon.png` (this also regenerates the Android and iOS folders, which the Windows build ignores). The UI uses `src/assets/nexdo-icon.png`, a 256 px copy of the same image; `src/assets/nexdo-logo.png` is a resized copy of `Nexdo_Logo.png`, kept for future use.
