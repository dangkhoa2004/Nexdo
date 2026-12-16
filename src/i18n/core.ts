/**
 * Minimal i18n: catalogs live next to the code that uses them (`defineMessages`), every catalog
 * has all three languages, and TypeScript checks that Vietnamese and Chinese match the English
 * shape. Messages that take values are functions.
 */
export const LANGUAGES = ["vi", "en", "zh"] as const;
export type Language = (typeof LANGUAGES)[number];
export type LanguagePreference = Language | "system";

export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = {
  vi: "Tiếng Việt",
  en: "English",
  zh: "中文（简体）",
};

const LOCALE_TAGS: Readonly<Record<Language, string>> = {
  vi: "vi-VN",
  en: "en-US",
  zh: "zh-CN",
};

export type Catalog<T> = Readonly<Record<Language, T>>;

export function defineMessages<T>(catalog: { en: T; vi: NoInfer<T>; zh: NoInfer<T> }): Catalog<T> {
  return catalog;
}

/** Picks a supported language from a BCP 47 tag such as "vi-VN" or "zh-Hans-CN". */
export function languageFromTag(tag: string | undefined): Language {
  const lower = (tag ?? "").toLowerCase();
  if (lower.startsWith("vi")) return "vi";
  if (lower.startsWith("zh")) return "zh";
  return "en";
}

export function resolveLanguage(preference: LanguagePreference | undefined): Language {
  if (preference && preference !== "system") return preference;
  return languageFromTag(typeof navigator === "undefined" ? undefined : navigator.language);
}

let active: Language = resolveLanguage("system");

/** The language in use. React code should prefer `useI18n()`, which also re-renders. */
export function activeLanguage(): Language {
  return active;
}

export function setActiveLanguage(language: Language): void {
  active = language;
  if (typeof document !== "undefined") document.documentElement.lang = language;
}

export function localeTag(language: Language = active): string {
  return LOCALE_TAGS[language];
}

/** For code outside React (notifications, formatting helpers). */
export function messagesFor<T>(catalog: Catalog<T>, language: Language = active): T {
  return catalog[language];
}
