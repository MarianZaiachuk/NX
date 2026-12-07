import { createContext, useContext, useEffect, useState } from "react";
import { getDictionary } from "../lib/i18n";

const LanguageContext = createContext(null);
const LANG_KEY = "nx:lang";

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === "uk" ? "uk" : "en";
  });

  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (next) => setLangState(next === "uk" ? "uk" : "en");
  const toggleLang = () => setLangState((prev) => (prev === "en" ? "uk" : "en"));
  const t = getDictionary(lang);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
