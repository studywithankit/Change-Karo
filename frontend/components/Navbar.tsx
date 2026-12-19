"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Globe, Menu, RefreshCw, X } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

const links = [
  { label: "Home", href: "/" },
  { label: "All PDF Tools", href: "/tools" },
  { label: "Organize PDF", href: "/tools#organize" },
  { label: "Convert PDF", href: "/tools#convert" },
  { label: "Edit PDF", href: "/tools#edit" },
  { label: "Security", href: "/tools#security" },
  { label: "AI Tools", href: "/tools#ai" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-white/95 backdrop-blur dark:border-night-border dark:bg-night-bg/95">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label="ChangeKaro home">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-lift">
            <RefreshCw size={20} strokeWidth={2.5} />
          </span>
          <span className="text-xl font-bold tracking-tight text-ink dark:text-night-text">
            Change<span className="text-primary dark:text-[#FF8A93]">Karo</span>
          </span>
        </Link>

        <div className="hidden items-center gap-5 lg:flex">
          {links.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="text-sm font-medium text-muted transition-colors hover:text-primary dark:text-night-muted"
            >
              {link.label}
            </Link>
          ))}
          <div className="flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-sm text-muted dark:border-night-border dark:text-night-muted">
            <Globe size={15} /> English <ChevronDown size={14} />
          </div>
          <ThemeToggle />
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            className="rounded-lg border border-line p-2 text-ink dark:border-night-border dark:text-night-text"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {open && (
        <div className="border-t border-line bg-white dark:border-night-border dark:bg-night-bg lg:hidden">
          <div className="mx-auto flex max-w-7xl flex-col px-4 py-3 sm:px-6">
            {links.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface dark:text-night-text dark:hover:bg-night-elevated"
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 flex items-center gap-2 border-t border-line px-3 pt-3 text-sm text-muted dark:border-night-border dark:text-night-muted">
              <Globe size={15} /> English (more languages later)
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
