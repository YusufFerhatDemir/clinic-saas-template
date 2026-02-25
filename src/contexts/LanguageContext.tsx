import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useCallback,
  useRef,
} from "react";

export type Language = "en"; // Add more: "de" | "es" | "fr" etc.

// Translation data type -- nested key-value structure
type TranslationData = Record<string, unknown>;

// In-memory translation cache
const translations: Record<Language, TranslationData> = {
  en: {},
};
const loadedLanguages = new Set<Language>();

async function loadLanguage(lang: Language): Promise<TranslationData> {
  if (loadedLanguages.has(lang)) return translations[lang];

  try {
    const module = await import(`@/services/translations/${lang}.ts`);
    translations[lang] = module[lang] || module.default;
    loadedLanguages.add(lang);
    return translations[lang];
  } catch {
    return translations.en;
  }
}

// Eagerly load English
import("@/services/translations/en.ts").then((m) => {
  translations.en = m.en || m.default;
  loadedLanguages.add("en");
});

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const LANGUAGE_STORAGE_KEY = "{{APP_SLUG}}_language";

function getStoredLanguage(): Language {
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY) as Language;
    if (stored === "en") return stored;
    // Add more checks for additional languages
  }
  return "en";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(getStoredLanguage);
  const [currentTranslations, setCurrentTranslations] = useState<TranslationData>(
    translations[getStoredLanguage()] || {},
  );

  // Sync with stored language on mount
  useEffect(() => {
    const storedLang = getStoredLanguage();
    if (storedLang !== language) setLanguageState(storedLang);
    if (!loadedLanguages.has(storedLang)) {
      loadLanguage(storedLang).then(setCurrentTranslations);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLanguage = useCallback((newLang: Language) => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, newLang);
    if (loadedLanguages.has(newLang)) {
      setCurrentTranslations(translations[newLang]);
      setLanguageState(newLang);
    } else {
      loadLanguage(newLang).then((data) => {
        setCurrentTranslations(data);
        setLanguageState(newLang);
      });
    }
  }, []);

  // Translation function -- stable reference via ref pattern
  const translationsRef = useRef(currentTranslations);
  translationsRef.current = currentTranslations;

  const t = useCallback((key: string): string => {
    const keys = key.split(".");
    let value: unknown = translationsRef.current;

    for (const k of keys) {
      if (value && typeof value === "object" && k in value) {
        value = (value as Record<string, unknown>)[k];
      } else {
        return key;
      }
    }

    return typeof value === "string" ? value : key;
  }, []);

  const contextValue = useMemo(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t],
  );

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
