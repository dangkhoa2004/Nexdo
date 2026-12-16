/** Static application metadata shown in Settings > About. Keep in sync with package.json and tauri.conf.json. */
export const APP_INFO = {
  name: "Nexdo",
  version: "0.1.0",
  build: import.meta.env.MODE === "production" ? "Release" : "Development",
  license: "Not yet specified. Not licensed for redistribution.",
} as const;
