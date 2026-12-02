"use client";
import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { useT } from "@/lib/i18n/client";

/** The theme is the `dark` class on <html> (set before paint by `themeScript`); watch it for changes. */
function subscribe(onChange: () => void) {
  const obs = new MutationObserver(onChange);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
}
const isDark = () => document.documentElement.classList.contains("dark");

export function ThemeToggle() {
  const t = useT();
  // The server can't know the theme: render the light icon there, then the real one after hydration.
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {}
  }
  const Icon = dark ? Moon : Sun;
  return (
    <button onClick={toggle} aria-label={dark ? t("Switch to light theme") : t("Switch to dark theme")} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-text">
      <Icon className="h-5 w-5" strokeWidth={1.9} aria-hidden />
    </button>
  );
}

/** Inline script that applies the saved/system theme before paint. */
export const themeScript = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark')}catch(e){}})()`;
