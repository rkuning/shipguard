import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { en } from "@/i18n/en";
import { glossaryEn, glossaryLabelsEn } from "@/i18n/glossary.en";
import { glossaryId, glossaryLabelsId } from "@/i18n/glossary.id";
import type { GlossaryDictionary, GlossaryLabels } from "@/i18n/glossary.types";
import { id } from "@/i18n/id";
import type { Language, TranslationDictionary } from "@/i18n/types";
import { runViewTransition } from "@/lib/motion";
import type { RiskLevel } from "@/types/api";

const LANG_STORAGE_KEY = "shipguard-lang";

function readInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === "en" ? "en" : "id";
  } catch {
    return "id";
  }
}

interface LanguageContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  t: TranslationDictionary;
  glossary: GlossaryDictionary;
  glossaryLabels: GlossaryLabels;
  formatNumber: (value: number, maxFractionDigits?: number) => string;
  formatPercent: (value: number, alreadyPct?: boolean) => string;
  localizeRiskLevel: (risk: RiskLevel) => string;
  localizeVerdict: (predictionCode: 0 | 1) => string;
  localizeRecommendation: (
    predictionCode: 0 | 1,
    discountOffered: number,
    weightInGms: number,
    backendText: string,
  ) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(readInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors in restricted privacy modes.
    }
  }, []);

  const toggleLang = useCallback(() => {
    const next: Language = lang === "id" ? "en" : "id";
    runViewTransition(() => {
      document.documentElement.lang = next;
      setLang(next);
    });
  }, [lang, setLang]);

  const value = useMemo<LanguageContextValue>(() => {
    const dict: TranslationDictionary = lang === "en" ? en : id;
    const glossary: GlossaryDictionary = lang === "en" ? glossaryEn : glossaryId;
    const glossaryLabels: GlossaryLabels = lang === "en" ? glossaryLabelsEn : glossaryLabelsId;
    const locale = lang === "en" ? "en-US" : "id-ID";

    const formatNumber = (num: number, maxFractionDigits = 2): string =>
      new Intl.NumberFormat(locale, { maximumFractionDigits: maxFractionDigits }).format(num);

    const formatPercent = (num: number, alreadyPct = false): string => {
      const pct = alreadyPct ? num : num * 100;
      return `${new Intl.NumberFormat(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(pct)}%`;
    };

    const localizeRiskLevel = (risk: RiskLevel): string => dict.common.riskLevels[risk];

    const localizeVerdict = (predictionCode: 0 | 1): string =>
      predictionCode === 1 ? dict.common.verdictDelayed : dict.common.verdictOnTime;

    const localizeRecommendation = (
      predictionCode: 0 | 1,
      discountOffered: number,
      weightInGms: number,
      backendText: string,
    ): string => {
      if (lang === "id") {
        return backendText;
      }
      if (predictionCode === 0) {
        return "Predicted on time. Continue regular warehouse packing and standard carrier handover.";
      }
      const drivers: string[] = [];
      if (discountOffered > 10) {
        drivers.push("high discount (> 10%)");
      }
      if (weightInGms >= 2000 && weightInGms <= 3999) {
        drivers.push("critical mid-weight band (2,000-3,999 g)");
      }
      if (drivers.length > 0) {
        return `Delay risk flagged (${drivers.join(" and ")}). Prioritize early packing, add carrier handover buffer, and monitor SLA closely.`;
      }
      return "Delay risk flagged. Prioritize early dispatch scheduling and verify courier pickup capacity.";
    };

    return {
      lang,
      setLang,
      toggleLang,
      t: dict,
      glossary,
      glossaryLabels,
      formatNumber,
      formatPercent,
      localizeRiskLevel,
      localizeVerdict,
      localizeRecommendation,
    };
  }, [lang, setLang, toggleLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
