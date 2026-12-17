// Fast Android APK for testing on your own phone: arm64 only, no LTO, parallel and incremental
// Rust codegen. The [profile.release] in src-tauri/Cargo.toml stays as is for real releases;
// Cargo's CARGO_PROFILE_RELEASE_* variables override it for this build only.
// Extra arguments are passed on, e.g. `npm run android:fast -- --debug`.
import { spawnSync } from "node:child_process";

const env = {
  ...process.env,
  CARGO_PROFILE_RELEASE_LTO: "false",
  CARGO_PROFILE_RELEASE_CODEGEN_UNITS: "16",
  CARGO_PROFILE_RELEASE_INCREMENTAL: "true",
};

const args = ["tauri", "android", "build", "--apk", "--target", "aarch64", ...process.argv.slice(2)];
const result = spawnSync("npx", args, { stdio: "inherit", env, shell: true });
process.exit(result.status ?? 1);
