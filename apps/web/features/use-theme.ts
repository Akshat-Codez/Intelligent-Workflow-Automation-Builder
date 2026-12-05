"use client";

import { useEffect, useState } from "react";

export type ThemeMode = "light" | "dark";
export type ThemePreference = ThemeMode | "system";

function resolveSystemTheme(): ThemeMode {
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function useThemePreference() {
  const [preference, setPreference] = useState<ThemePreference>("system");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [mounted, setMounted] = useState(false);
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("leaveos-theme");
    } catch {
      setStorageError("Saved demo settings could not be loaded. The default workspace is displayed.");
    }

    const nextPref: ThemePreference =
      saved === "dark" || saved === "light" || saved === "system" ? saved : "system";
    const resolved: ThemeMode = nextPref === "system" ? resolveSystemTheme() : nextPref;

    setPreference(nextPref);
    setTheme(resolved);
    document.documentElement.dataset.theme = resolved;
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || preference !== "system" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const next: ThemeMode = mq.matches ? "dark" : "light";
      setTheme(next);
      document.documentElement.dataset.theme = next;
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [mounted, preference]);

  function changeTheme(next: ThemePreference) {
    const resolved: ThemeMode = next === "system" ? resolveSystemTheme() : next;
    setPreference(next);
    setTheme(resolved);
    document.documentElement.dataset.theme = resolved;
    try {
      if (next === "system") {
        localStorage.removeItem("leaveos-theme");
      } else {
        localStorage.setItem("leaveos-theme", next);
      }
      setStorageError("");
    } catch {
      setStorageError("The browser could not save your theme preference.");
    }
  }

  function toggleTheme() {
    changeTheme(theme === "dark" ? "light" : "dark");
  }

  return { theme, preference, mounted, changeTheme, toggleTheme, storageError };
}
