"use client";

import { useRouter } from "next/navigation";
import { LockKeyhole, MousePointerClick, ShieldCheck, Sparkles } from "lucide-react";
import UploadDropzone from "@/components/UploadDropzone";
import { useFileStore } from "@/components/FileStore";

const ACCEPT = ["application/pdf", ".pdf"];
const MAX_SIZE = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB || 512) * 1024 * 1024;

export default function Hero() {
  const router = useRouter();
  const { addFiles } = useFileStore();

  function handleFiles(files: File[]) {
    if (files.length === 0) return;
    addFiles(files);
    router.push("/merge-pdf");
  }

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-surface to-white dark:from-night-bg dark:to-night-bg">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-primary/5 blur-3xl" />
      <div className="mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-4 py-1.5 text-sm font-semibold text-primary">
            <Sparkles size={15} /> Free to use. No account needed.
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight text-ink sm:text-5xl lg:text-6xl dark:text-night-text">
            Every PDF Tool You Need.{" "}
            <span className="text-primary">Completely Free.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted sm:text-lg dark:text-night-muted">
            Convert, edit, organize, compress and manage your PDF documents in one simple place.
            No subscriptions. No unnecessary complications.
          </p>
          <a href="/student-tools" className="btn-primary mt-5">Student Tools · Photo, signature &amp; PDF →</a>
        </div>

        <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6 dark:border-night-border dark:bg-night-panel">
          <UploadDropzone
            accept={ACCEPT}
            multiple
            files={[]}
            onFiles={handleFiles}
            onRemove={() => undefined}
            maxSize={MAX_SIZE}
            hint="Supports PDF files up to the configured size limit. Dropping files opens Merge PDF."
          />
        </div>

        <div className="mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-center gap-x-7 gap-y-3 text-sm text-muted dark:text-night-muted">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck size={17} className="text-success" /> Your files stay private
          </span>
          <span className="inline-flex items-center gap-2">
            <LockKeyhole size={17} className="text-success" /> Processed securely
          </span>
          <span className="inline-flex items-center gap-2">
            <MousePointerClick size={17} className="text-success" /> Simple, no sign-up
          </span>
        </div>
      </div>
    </section>
  );
}
