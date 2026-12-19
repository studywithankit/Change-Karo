"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle({ label = false }: { label?: boolean }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("changekaro-theme", next ? "dark" : "light");
    } catch {
      // Storage may be unavailable in private browsing; the toggle still works.
    }
    setDark(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className="inline-flex items-center gap-2 rounded-lg border border-line px-2.5 py-1.5 text-sm text-muted transition-colors hover:border-primary hover:text-primary dark:border-night-border dark:text-night-muted dark:hover:text-primary"
    >
      {dark ? <Sun size={16} /> : <Moon size={16} />}
      {label && <span>{dark ? "Light" : "Dark"}</span>}
    </button>
  );
}
