import Link from "next/link";
import type { ReactNode } from "react";

export default function InfoPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
      <h1 className="text-4xl font-extrabold tracking-tight text-ink dark:text-night-text">{title}</h1>
      <p className="mt-3 text-lg text-muted dark:text-night-muted">{intro}</p>
      <div className="mt-10 space-y-5 rounded-2xl border border-line bg-white dark:border-night-border dark:bg-night-panel p-6 text-sm leading-7 text-muted dark:text-night-muted shadow-card sm:p-8">
        {children}
      </div>
      <Link href="/tools" className="mt-8 inline-block font-semibold text-primary hover:underline">
        Browse all tools →
      </Link>
    </section>
  );
}
