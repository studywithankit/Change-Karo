import type { Metadata } from "next";
import { ToolDirectory } from "@/components/Sections";

export const metadata: Metadata = {
  title: "All PDF Tools — ChangeKaro",
  description: "Browse every available free PDF tool on ChangeKaro.",
};

export default function ToolsPage() {
  return (
    <>
      <section className="border-b border-line bg-surface px-4 py-14 dark:border-night-border dark:bg-night-panel sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-4xl font-extrabold tracking-tight text-ink dark:text-night-text">All PDF tools</h1>
          <p className="mt-3 max-w-2xl text-muted dark:text-night-muted">
            Every tool below is free, works without an account, and runs on our servers — no
            placeholders, no locked features.
          </p>
        </div>
      </section>
      <ToolDirectory full />
    </>
  );
}
