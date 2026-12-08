import type { ThemePreference } from "@/types/domain";

export function applyThemePreference(theme: ThemePreference): void {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  if (theme === "LIGHT") {
    root.dataset.theme = "light";
    return;
  }

  if (theme === "SYSTEM" && typeof window !== "undefined") {
    const prefersLight =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: light)").matches;
    root.dataset.theme = prefersLight ? "light" : "dark";
    return;
  }

  root.dataset.theme = "dark";
}
