import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import esMX from "./locales/es-MX.json";
import enUS from "./locales/en-US.json";

const LOCALE_KEY = "habits.locale";

export const locales = ["es-MX", "en-US"] as const;
export type Locale = (typeof locales)[number];

function isLocale(value: string | null): value is Locale {
  return value === "es-MX" || value === "en-US";
}

function storedLocale(): Locale | null {
  try {
    const value = localStorage.getItem(LOCALE_KEY);
    return isLocale(value) ? value : null;
  } catch {
    return null;
  }
}

export function detectLocale(): Locale {
  const stored = storedLocale();
  if (stored) return stored;
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const language of languages) {
    if (language.toLowerCase().startsWith("en")) return "en-US";
    if (language.toLowerCase().startsWith("es")) return "es-MX";
  }
  return "es-MX";
}

export function setLocale(locale: Locale) {
  try {
    localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    // Private mode: the language still changes for this visit.
  }
  void i18n.changeLanguage(locale);
}

function applyDocumentLocale(locale: string) {
  document.documentElement.lang = locale;
  document.title = i18n.t("app.title");
}

void i18n.use(initReactI18next).init({
  resources: {
    "es-MX": { translation: esMX },
    "en-US": { translation: enUS },
  },
  lng: detectLocale(),
  fallbackLng: "es-MX",
  initAsync: false,
  interpolation: { escapeValue: false },
  returnNull: false,
});

applyDocumentLocale(i18n.language);
i18n.on("languageChanged", applyDocumentLocale);

export default i18n;
