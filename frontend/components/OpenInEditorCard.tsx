"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";

import { useFileStore } from "@/components/FileStore";

export function OpenInEditorCard({ file, prepare, disabled }: { file: File | null; prepare?: () => Promise<File>; disabled?: boolean }) {
  const router = useRouter();
  const { setEditorFile } = useFileStore();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  const handleOpen = async () => {
    setPending(true);
    setError(false);
    try {
      setEditorFile(prepare ? await prepare() : file);
      router.push("/pdf-editor");
    } catch {
      setError(true);
      setPending(false);
    }
  };

  return (
    <div className="mt-8 rounded-2xl border border-[color:var(--editor-border)] bg-[var(--editor-surface)] p-5 sm:flex sm:items-center sm:justify-between sm:gap-4">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[color:var(--editor-text)]">
          <Sparkles className="h-4 w-4 text-[color:var(--editor-accent-text)]" />
          Need more control over your PDF?
        </h3>
        <p className="mt-1 text-xs text-[color:var(--editor-muted)]">
          Continue working on your document in ChangeKaro Full PDF Editor. Access advanced editing, annotations, page management, and more in one workspace.
        </p>
      </div>
      {error && <p role="alert">Could not prepare the PDF. Check your selection and retry.</p>}
      <button disabled={pending || disabled}
        type="button"
        onClick={handleOpen}
        className="mt-3 inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white hover:bg-primary-hover sm:mt-0"
      >
        {pending ? "Preparing PDF…" : "Open in Full PDF Editor"} <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
