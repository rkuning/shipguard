import { useCallback, useEffect, useState } from "react";
import { runViewTransition } from "@/lib/motion";

const THEME_STORAGE_KEY = "shipguard-theme";

type StoredTheme = "light" | "dark" | null;
export type ResolvedTheme = "light" | "dark";

function readSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredTheme(): StoredTheme {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return val === "light" || val === "dark" ? val : null;
  } catch {
    return null;
  }
}

function applyThemeToDocument(stored: StoredTheme): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (stored === "light" || stored === "dark") {
    meta?.setAttribute("content", stored);
    document.documentElement.dataset.theme = stored;
  } else {
    meta?.setAttribute("content", "light dark");
    delete document.documentElement.dataset.theme;
  }
}

export function useTheme() {
  const [stored, setStored] = useState<StoredTheme>(readStoredTheme);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(readSystemTheme);

  const resolvedTheme: ResolvedTheme = stored ?? systemTheme;

  useEffect(() => {
    applyThemeToDocument(stored);
  }, [stored]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? "dark" : "light");
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) {
        setStored(readStoredTheme());
      }
    };

    mq.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    return () => {
      mq.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const target: ResolvedTheme = resolvedTheme === "dark" ? "light" : "dark";
    const currentSystem = readSystemTheme();
    // Clear storage when reverting back to OS default so future OS changes stay synced.
    const nextStored: StoredTheme = target === currentSystem ? null : target;
    try {
      if (nextStored === null) {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, nextStored);
      }
    } catch {
      // Storage may be blocked in restricted browser sessions; apply in-memory anyway.
    }
    runViewTransition(() => {
      applyThemeToDocument(nextStored);
      setStored(nextStored);
    });
  }, [resolvedTheme]);

  return { resolvedTheme, toggleTheme };
}
