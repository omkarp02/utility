export type ThemePref = "system" | "light" | "dark";
export const THEME_KEY = "tab-theme";
export const THEME_COLORS = { light: "#2c46d6", dark: "#0b1028" } as const;

/**
 * Runs before first paint (inlined in <head>) so a saved choice never flashes the wrong theme.
 * Keep it dependency-free: it is stringified.
 */
export function applyTheme(pref: string | null, colors: { light: string; dark: string }) {
  const root = document.documentElement;
  const mode = pref === "light" || pref === "dark" ? pref : null;
  if (mode) root.dataset.theme = mode;
  else delete root.dataset.theme;
  const dark = mode ? mode === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.setAttribute("content", dark ? colors.dark : colors.light);
    m.removeAttribute("media");
  });
}

// Runs once immediately (no flash), and again after parsing: Next may add theme-color tags later in <head>.
export const themeBootScript = `try{var f=${applyTheme.toString()},a=function(){f(localStorage.getItem(${JSON.stringify(THEME_KEY)}),${JSON.stringify(THEME_COLORS)})};a();document.addEventListener("DOMContentLoaded",a)}catch(e){}`;
