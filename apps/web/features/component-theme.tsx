"use client";

import { Theme } from "@astryxdesign/core/theme";
import type { ReactNode } from "react";
import { defaultThemeSlug, themes } from "../src/astryx-themes";

export function ComponentTheme({ children, mode = "light" }: { children: ReactNode; mode?: "light" | "dark" }) {
  return <Theme theme={themes[defaultThemeSlug]} mode={mode}>{children}</Theme>;
}
