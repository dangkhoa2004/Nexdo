import type { Accent, ThemeMode } from "@/domain/types";

interface AccentTokens {
  primary: string;
  hover: string;
  muted: string;
  label: string;
}

/** Accent palettes. Lavender is the specification default and matches the dark tokens. */
export const ACCENT_TOKENS: Readonly<Record<Accent, { dark: AccentTokens; light: AccentTokens }>> =
  {
    lavender: {
      dark: { primary: "#aea7f0", hover: "#c0baff", muted: "#696992", label: "Lavender" },
      light: { primary: "#6c5fd6", hover: "#5b4ec4", muted: "#b9b2e8", label: "Lavender" },
    },
    violet: {
      dark: { primary: "#b58cf2", hover: "#c9a9ff", muted: "#6b4f9a", label: "Violet" },
      light: { primary: "#7b4fd0", hover: "#6a3fbc", muted: "#c4aef0", label: "Violet" },
    },
    rose: {
      dark: { primary: "#e8a2c4", hover: "#f4bbd6", muted: "#8a5a72", label: "Rose" },
      light: { primary: "#b8457a", hover: "#a13a68", muted: "#e4b3ca", label: "Rose" },
    },
    mint: {
      dark: { primary: "#8fd6bc", hover: "#a9ead2", muted: "#4f7d6c", label: "Mint" },
      light: { primary: "#2f8c70", hover: "#267560", muted: "#a9dccb", label: "Mint" },
    },
    sky: {
      dark: { primary: "#9cc8f0", hover: "#b6dbff", muted: "#557891", label: "Sky" },
      light: { primary: "#2f74b8", hover: "#27629c", muted: "#b2d4f0", label: "Sky" },
    },
  };

export function resolveTheme(mode: ThemeMode, systemPrefersDark: boolean): "dark" | "light" {
  if (mode === "system") return systemPrefersDark ? "dark" : "light";
  return mode;
}

/** Applies theme, accent and density to the document root. Safe to call repeatedly. */
export function applyTheme(
  mode: ThemeMode,
  accent: Accent,
  density: "comfortable" | "compact",
  root: HTMLElement = document.documentElement,
  systemPrefersDark: boolean = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true,
): void {
  const theme = resolveTheme(mode, systemPrefersDark);
  const tokens = ACCENT_TOKENS[accent][theme];
  root.dataset["theme"] = theme;
  root.dataset["density"] = density;
  root.dataset["accent"] = accent;
  root.style.setProperty("--primary", tokens.primary);
  root.style.setProperty("--primary-hover", tokens.hover);
  root.style.setProperty("--primary-muted", tokens.muted);
}
