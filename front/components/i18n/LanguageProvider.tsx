"use client";

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";

import { translations, type Language } from "@/locales";

type LanguageContextType = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: typeof translations.en;
};

const LanguageContext = createContext<LanguageContextType | null>(null);

function readStoredLanguage(): Language {
  if (typeof window === "undefined") {
    return "my";
  }

  const saved = localStorage.getItem("everywheredeli-language");
  return saved === "en" || saved === "my" ? saved : "my";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(readStoredLanguage);

  const setLanguage = (value: Language) => {
    setLanguageState(value);
    localStorage.setItem("everywheredeli-language", value);
  };

  const t = translations[language];

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }

  return context;
}
