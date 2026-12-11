"use client";
import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { THEME_COLORS, THEME_KEY, applyTheme, type ThemePref } from "@/lib/theme";

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key === THEME_KEY) { applyTheme(e.newValue, THEME_COLORS); cb(); } };
  // In System mode, keep the browser bar colour in step when the device switches.
  const mq = matchMedia("(prefers-color-scheme: dark)");
  const onScheme = () => applyTheme(localStorage.getItem(THEME_KEY), THEME_COLORS);
  window.addEventListener("storage", onStorage);
  mq.addEventListener("change", onScheme);
  return () => { listeners.delete(cb); window.removeEventListener("storage", onStorage); mq.removeEventListener("change", onScheme); };
}
const read = (): ThemePref => {
  const v = localStorage.getItem(THEME_KEY);
  return v === "light" || v === "dark" ? v : "system";
};

const OPTIONS = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
] as const;

export function ThemeSwitch() {
  const pref = useSyncExternalStore(subscribe, read, () => "system" as ThemePref);
  function choose(next: ThemePref) {
    if (next === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, next);
    applyTheme(next === "system" ? null : next, THEME_COLORS);
    listeners.forEach((l) => l());
  }
  return (
    <div role="radiogroup" aria-label="Appearance" className="seg mt-4 grid grid-cols-3">
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={pref === value}
          onClick={() => choose(value)}
          className="flex items-center justify-center gap-2"
        >
          <Icon className="size-4" aria-hidden /> {label}
        </button>
      ))}
    </div>
  );
}
