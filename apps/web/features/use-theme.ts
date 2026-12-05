"use client";

import { useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";

export function useThemePreference() {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("leaveos-theme");
      const next: ThemeMode = saved === "dark" || saved === "light" ? saved : "light";
      setTheme(next);
      document.documentElement.dataset.theme = next;
    } catch {
      setStorageError("Saved demo settings could not be loaded. The default workspace is displayed.");
    }
  }, []);

  function changeTheme(next: ThemeMode) {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("leaveos-theme", next);
    } catch {
      setStorageError("The browser could not save your theme preference.");
    }
  }

  function toggleTheme() {
    changeTheme(theme === "dark" ? "light" : "dark");
  }

  return { theme, changeTheme, toggleTheme, storageError };
}
