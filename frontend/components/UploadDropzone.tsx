"use client";

import { useCallback, useState, type ReactNode } from "react";
import { useDropzone, type FileRejection } from "react-dropzone";
import { FileText, UploadCloud, X } from "lucide-react";
import { formatBytes } from "@/lib/api";

type Props = {
  accept: string[];
  multiple: boolean;
  files: File[];
  onFiles: (files: File[]) => void;
  onRemove: (index: number) => void;
  disabled?: boolean;
  maxSize?: number;
  hint?: string;
  extraActions?: (index: number) => ReactNode;
};

export default function UploadDropzone({
  accept,
  multiple,
  files,
  onFiles,
  onRemove,
  disabled = false,
  maxSize,
  hint,
  extraActions,
}: Props) {
  const [error, setError] = useState<string | null>(null);

  // react-dropzone expects MIME keys. Extension-only entries are grouped under
  // a generic key so they are still matched by file name.
  const acceptMap = accept.reduce<Record<string, string[]>>((map, value) => {
    if (value.startsWith(".")) {
      map["application/octet-stream"] = [
        ...(map["application/octet-stream"] ?? []),
        value,
      ];
    } else {
      map[value] = map[value] ?? [];
    }
    return map;
  }, {});

  const onDrop = useCallback(
    (accepted: File[], rejected: FileRejection[]) => {
      if (rejected.length > 0) {
        setError("Some files were rejected. Check the file type and size.");
        return;
      }
      setError(null);
      onFiles(accepted);
    },
    [onFiles],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: acceptMap,
    multiple,
    disabled,
    maxSize,
    noClick: disabled,
    noKeyboard: disabled,
  });

  return (
    <div>
      <div
        {...getRootProps({
          role: "button",
          "aria-label": isDragActive ? "Drop your files here" : "Drag and drop your files here or click to browse from your device",
          className: `group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-all ${
            isDragActive
              ? "border-primary bg-primary-soft dark:bg-primary/10"
              : "border-line bg-surface hover:border-primary hover:bg-primary-soft/60 dark:border-night-border dark:bg-night-elevated dark:hover:bg-night-elevated"
          } ${disabled ? "pointer-events-none opacity-60" : ""}`,
        })}
      >
        <input {...getInputProps()} aria-label="Choose files" />
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-primary shadow-card dark:bg-night-panel">
          <UploadCloud size={26} />
        </span>
        <p className="text-base font-semibold text-ink dark:text-night-text">
          {isDragActive ? "Drop your files here" : "Drag and drop your files here"}
        </p>
        <p className="mt-1 text-sm text-muted dark:text-night-muted">or click to browse from your device</p>
        {hint && <p className="mt-3 text-xs text-muted dark:text-night-muted">{hint}</p>}
      </div>

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      {files.length > 0 && (
        <ul className="mt-5 space-y-2">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 dark:border-night-border dark:bg-night-panel"
            >
              <FileText size={18} className="shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink dark:text-night-text">{file.name}</p>
                <p className="text-xs text-muted">{formatBytes(file.size)}</p>
              </div>
              {extraActions?.(index)}
              <button
                type="button"
                onClick={() => onRemove(index)}
                disabled={disabled}
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface hover:text-danger disabled:opacity-50 dark:text-night-muted dark:hover:bg-night-elevated"
                aria-label={`Remove ${file.name}`}
              >
                <X size={17} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
