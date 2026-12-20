"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { translate, type Language } from "@/lib/i18n";

const key = "changekaro-theme";
let preference: string | null = null;

function apply(value: string | null) {
  preference = value === "dark" || value === "light" ? value : null;
  const dark = preference ? preference === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", dark);
}

// Mount once in the root layout. All controls derive their icon and accessible
// name directly from the root class, including before React hydrates.
export function ThemeSync() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const system = () => { if (!preference) apply(null); };
    const sync = () => {
      try { apply(localStorage.getItem(key)); } catch { apply(preference); }
    };
    const storage = (event: StorageEvent) => {
      if (!event.key || event.key === key) sync();
    };
    sync();
    window.addEventListener("storage", storage);
    media.addEventListener("change", system);
    return () => {
      window.removeEventListener("storage", storage);
      media.removeEventListener("change", system);
    };
  }, []);
  return null;
}

export default function ThemeToggle({ label = false, language = "en" }: { label?: boolean; language?: Language }) {
  function toggle() {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
    apply(next);
    try { localStorage.setItem(key, next); } catch { /* session-only preference */ }
  }

  return (
    <button type="button" onClick={toggle} data-theme-toggle
      className="inline-flex items-center rounded-lg border border-line px-2.5 py-2 text-sm text-muted hover:border-primary dark:border-night-border dark:text-night-text">
      {(["darkMode", "lightMode"] as const).map((mode, index) => (
        <span key={mode} title={translate(language, mode)} className={index ? "hidden items-center gap-2 dark:flex" : "flex items-center gap-2 dark:hidden"}>
          {index ? <Sun size={16} /> : <Moon size={16} />}
          <span className={label ? "" : "sr-only"}>{translate(language, mode)}</span>
        </span>
      ))}
    </button>
  );
}