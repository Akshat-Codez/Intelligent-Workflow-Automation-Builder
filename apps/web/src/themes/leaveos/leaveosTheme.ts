import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

export const leaveosTheme = defineTheme({
  name: "leaveos",
  extends: neutralTheme,
  tokens: {
    "--font-family-body": "Manrope, Arial, sans-serif",
    "--font-family-heading": "Manrope, Arial, sans-serif",
    "--color-accent": ["#8B6C38", "#C6AA76"],
    "--color-on-accent": ["#FFFFFF", "#121412"],
    "--color-text-accent": ["#76592D", "#D8BF90"],
    "--color-icon-accent": ["#76592D", "#D8BF90"],
    "--color-text-primary": ["#252923", "#F4F0E6"],
    "--color-text-secondary": ["#50554B", "#C8C8BC"],
    "--color-background-body": ["#F4F0E6", "#121412"],
    "--color-background-surface": ["#FAF7F0", "#252923"],
    "--color-background-card": ["#FAF7F0", "#252923"],
    "--color-border-emphasized": ["#D4CDBE", "#41463E"],
  },
});
