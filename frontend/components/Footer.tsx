import Link from "next/link";
import { RefreshCw } from "lucide-react";

const columns = [
  {
    title: "Product",
    links: [
      { label: "Student Tools", href: "/student-tools" },
      { label: "Guides", href: "/guides" },
      { label: "How it works", href: "/how-it-works" },
      { label: "Supported formats", href: "/supported-formats" },
      { label: "Changelog", href: "/changelog" },
      { label: "About Us", href: "/about" },
      { label: "All Tools", href: "/tools" },
      { label: "Help and Support", href: "/help" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="border-t border-line bg-surface dark:border-night-border dark:bg-night-panel">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white">
              <RefreshCw size={20} strokeWidth={2.5} />
            </span>
            <span className="text-lg font-bold text-ink dark:text-night-text">
              Change<span className="text-[#bf2533] dark:text-[#FF8A93]">Karo</span>
            </span>
          </div>
          <p className="mt-4 max-w-md text-sm leading-6 text-[#555862] dark:text-night-muted">
            Free PDF tools for everyone. Convert, organize, edit and secure documents without an
            account, subscription or advertisement.
          </p>
        </div>

        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="text-sm font-semibold text-ink dark:text-night-text">{column.title}</h3>
            <ul className="mt-4 space-y-3">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link prefetch={false} href={link.href} className="text-sm text-[#555862] hover:text-[#bf2533] dark:text-night-muted">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-line dark:border-night-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-[#555862] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 dark:text-night-muted">
          <p>© {new Date().getFullYear()} ChangeKaro. All rights reserved.</p>
          <p>Free to use. No account required. Check each tool’s privacy details.</p>
        </div>
      </div>
    </footer>
  );
}
