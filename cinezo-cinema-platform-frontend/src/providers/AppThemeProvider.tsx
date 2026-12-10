"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

type ThemeMode = "light" | "dark";

interface ThemeContextType {
  mode: ThemeMode;
  toggleTheme: () => void;
  setMode: (_mode: ThemeMode) => void;
}

const ThemeModeContext = createContext<ThemeContextType>({
  mode: "light",
  toggleTheme: () => {},
  setMode: () => {},
});

export const useThemeMode = () => useContext(ThemeModeContext);

const THEME_STORAGE_KEY = "cinema_theme_mode";

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  if (mode === "dark") {
    document.documentElement.classList.add("dark");
    document.documentElement.setAttribute("data-theme", "dark");
  } else {
    document.documentElement.classList.remove("dark");
    document.documentElement.setAttribute("data-theme", "light");
  }
}

export default function AppThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Always initialize identically on SSR and first client render to prevent hydration mismatch
  const [mode, setModeState] = useState<ThemeMode>("light");

  // Sync with saved preference / pre-paint DOM attribute after mount
  useEffect(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    const resolved: ThemeMode =
      saved === "dark" || saved === "light"
        ? saved
        : window.matchMedia?.("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setModeState(resolved);
    applyThemeToDom(resolved);
  }, []);

  const setMode = useCallback((newMode: ThemeMode) => {
    setModeState(newMode);
    if (typeof window !== "undefined") {
      localStorage.setItem(THEME_STORAGE_KEY, newMode);
    }
    applyThemeToDom(newMode);
  }, []);

  const toggleTheme = useCallback(() => {
    setModeState((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      if (typeof window !== "undefined") {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      }
      applyThemeToDom(next);
      return next;
    });
  }, []);

  const contextValue = useMemo(
    () => ({ mode, toggleTheme, setMode }),
    [mode, toggleTheme, setMode],
  );

  return (
    <ThemeModeContext.Provider value={contextValue}>
      {children}
    </ThemeModeContext.Provider>
  );
}
