"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";

import { useFileStore } from "@/components/FileStore";

export function OpenInEditorCard({ file }: { file: File | null }) {
  const router = useRouter();
  const { setFiles } = useFileStore();

  const handleOpen = () => {
    if (file) {
      setFiles([file]);
    }
    router.push("/pdf-editor");
  };

  return (
    <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:flex sm:items-center sm:justify-between sm:gap-4">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Sparkles className="h-4 w-4 text-rose-600" />
          Need more control over your PDF?
        </h3>
        <p className="mt-1 text-xs text-slate-600">
          Continue working on your document in ChangeKaro Full PDF Editor. Access advanced editing, annotations, page management, and more in one workspace.
        </p>
      </div>
      <button
        type="button"
        onClick={handleOpen}
        className="mt-3 inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 sm:mt-0"
      >
        Open in Full PDF Editor <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
