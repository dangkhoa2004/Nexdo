import { createContext, Fragment, useContext, type ReactNode } from "react";
import { activeLanguage, localeTag, setActiveLanguage, type Catalog, type Language } from "./core";

const I18nContext = createContext<Language | null>(null);

/**
 * Provides the language. The subtree is keyed by language, so switching language re-renders
 * everything, including text produced by helpers outside React (date labels and the like).
 */
export function I18nProvider({ language, children }: { language: Language; children: ReactNode }) {
  if (activeLanguage() !== language) setActiveLanguage(language);
  return (
    <I18nContext.Provider value={language}>
      <Fragment key={language}>{children}</Fragment>
    </I18nContext.Provider>
  );
}

export function useLanguage(): Language {
  return useContext(I18nContext) ?? activeLanguage();
}

/** The messages of a catalog in the current language. */
export function useMessages<T>(catalog: Catalog<T>): T {
  return catalog[useLanguage()];
}

/** BCP 47 tag for Intl/Date formatting in the current language. */
export function useLocale(): string {
  return localeTag(useLanguage());
}
