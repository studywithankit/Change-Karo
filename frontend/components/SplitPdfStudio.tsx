"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { PDFDocument } from "pdf-lib";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileArchive,
  FileText,
  FileUp,
  Loader2,
  Plus,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { createJob, downloadUrl, formatBytes, getJob } from "@/lib/api";
import { OpenInEditorCard } from "@/components/OpenInEditorCard";

type SplitMode = "ranges" | "extract" | "individual" | "interval";

type RangeItem = { id: string; start: number; end: number };

type PlannedOutput = {
  index: number;
  filename: string;
  pages: number[];
  label: string;
};

type GeneratedOutput = {
  filename: string;
  label: string;
  pageCount: number;
  size: number;
  url: string;
};

function parseManualPages(raw: string, total: number): { pages: number[]; error: string | null } {
  const cleaned = raw.trim();
  if (!cleaned) return { pages: [], error: null };
  const result: number[] = [];
  const seen = new Set<number>();
  for (const part of cleaned.split(",")) {
    const token = part.trim();
    if (!token) return { pages: [], error: "Remove extra commas in page list." };
    if (token.includes("-")) {
      const [a, b, ...rest] = token.split("-");
      if (rest.length > 0 || !/^\d+$/.test(a.trim()) || !/^\d+$/.test(b.trim())) {
        return { pages: [], error: `Invalid range "${token}".` };
      }
      const start = Number(a.trim());
      const end = Number(b.trim());
      if (start < 1 || end < start || end > total) {
        return { pages: [], error: `Range "${token}" is out of bounds (1–${total}).` };
      }
      for (let p = start; p <= end; p++) {
        if (!seen.has(p)) {
          seen.add(p);
          result.push(p);
        }
      }
    } else {
      if (!/^\d+$/.test(token)) return { pages: [], error: `Invalid page "${token}".` };
      const p = Number(token);
      if (p < 1 || p > total) return { pages: [], error: `Page ${p} is out of bounds (1–${total}).` };
      if (!seen.has(p)) {
        seen.add(p);
        result.push(p);
      }
    }
  }
  return { pages: result, error: null };
}

export function SplitPdfStudio() {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [loadingThumbs, setLoadingThumbs] = useState(false);

  const [mode, setMode] = useState<SplitMode>("ranges");
  const [ranges, setRanges] = useState<RangeItem[]>([{ id: "r1", start: 1, end: 1 }]);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [manualExtract, setManualExtract] = useState("");
  const [sortExtracted, setSortExtracted] = useState(true);
  const [interval, setIntervalVal] = useState(5);
  const [prefix, setPrefix] = useState("document");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const lastClickedRef = useRef<number | null>(null);
  const [jumpPage, setJumpPage] = useState("");
  const [previewPage, setPreviewPage] = useState<number | null>(null);
  const [previewZoom, setPreviewZoom] = useState(1);

  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [results, setResults] = useState<GeneratedOutput[] | null>(null);
  const [zipUrl, setZipUrl] = useState<string | null>(null);
  const [zipBusy, setZipBusy] = useState(false);

  // Cleanup object URLs on unmount or reset
  useEffect(() => {
    return () => {
      results?.forEach((r) => URL.revokeObjectURL(r.url));
    };
  }, [results]);

  const loadPdf = useCallback(async (file: File) => {
    setError(null);
    setResults(null);
    setZipUrl(null);
    setThumbnails({});
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
      const count = doc.getPageCount();
      if (count < 1) throw new Error("This PDF has no pages.");

      setPdfFile(file);
      setPdfBytes(bytes);
      setTotalPages(count);
      setPrefix(file.name.replace(/\.pdf$/i, "").replace(/[^a-zA-Z0-9-_]+/g, "_") || "document");
      setRanges([{ id: "r1", start: 1, end: Math.min(5, count) }]);
      setSelectedPages([]);
      setManualExtract("");

      // Lazy render thumbnails with pdfjs-dist
      setLoadingThumbs(true);
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const loadingTask = pdfjs.getDocument({ data: bytes.slice() });
      const pdf = await loadingTask.promise;

      const limit = Math.min(count, 60);
      for (let p = 1; p <= limit; p++) {
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale: 0.35 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport }).promise;
          const dataUrl = canvas.toDataURL("image/jpeg", 0.75);
          setThumbnails((prev) => ({ ...prev, [p]: dataUrl }));
        }
      }
      setLoadingThumbs(false);
    } catch (err) {
      setLoadingThumbs(false);
      const msg = err instanceof Error ? err.message : "Could not read PDF.";
      if (msg.toLowerCase().includes("encrypt")) {
        setError("This PDF is password-protected. Please unlock it first using Unlock PDF.");
      } else {
        setError("Could not open this PDF. The file may be corrupted or invalid.");
      }
    }
  }, []);

  const dropzone = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    multiple: false,
    onDrop: (accepted, rejected) => {
      if (rejected.length > 0) {
        setError("Please upload a valid PDF file (.pdf).");
        return;
      }
      if (accepted[0]) void loadPdf(accepted[0]);
    },
  });

  const handleThumbClick = (pageNum: number, e: React.MouseEvent) => {
    if (e.shiftKey && lastClickedRef.current !== null) {
      const start = Math.min(lastClickedRef.current, pageNum);
      const end = Math.max(lastClickedRef.current, pageNum);
      const range = Array.from({ length: end - start + 1 }, (_, i) => start + i);
      setSelectedPages((prev) => Array.from(new Set([...prev, ...range])));
    } else {
      setSelectedPages((prev) =>
        prev.includes(pageNum) ? prev.filter((p) => p !== pageNum) : [...prev, pageNum]
      );
    }
    lastClickedRef.current = pageNum;
    if (mode !== "extract") setMode("extract");
  };

  const rangeValidation = useMemo(() => {
    const errors: string[] = [];
    const seen = new Set<number>();
    let hasOverlap = false;
    for (const r of ranges) {
      if (r.start < 1 || r.end < 1 || r.start > totalPages || r.end > totalPages) {
        errors.push(`Range ${r.start}–${r.end} is out of bounds (1–${totalPages}).`);
      } else if (r.start > r.end) {
        errors.push(`Start page (${r.start}) cannot be greater than end page (${r.end}).`);
      } else {
        for (let p = r.start; p <= r.end; p++) {
          if (seen.has(p)) hasOverlap = true;
          seen.add(p);
        }
      }
    }
    return { errors, hasOverlap };
  }, [ranges, totalPages]);

  const manualExtractParsed = useMemo(
    () => parseManualPages(manualExtract, totalPages),
    [manualExtract, totalPages]
  );

  const effectiveExtractPages = useMemo(() => {
    const base = manualExtract.trim() ? manualExtractParsed.pages : selectedPages;
    return sortExtracted ? [...base].sort((a, b) => a - b) : base;
  }, [manualExtract, manualExtractParsed.pages, selectedPages, sortExtracted]);

  const plannedOutputs: PlannedOutput[] = useMemo(() => {
    if (!totalPages) return [];
    const safePrefix = prefix.trim().replace(/[^a-zA-Z0-9-_]+/g, "_") || "document";
    if (mode === "ranges") {
      if (rangeValidation.errors.length > 0) return [];
      return ranges.map((r, i) => {
        const pages = Array.from({ length: r.end - r.start + 1 }, (_, k) => r.start + k);
        return {
          index: i + 1,
          filename: `${safePrefix}_part_${i + 1}.pdf`,
          pages,
          label: r.start === r.end ? `Page ${r.start}` : `Pages ${r.start}–${r.end}`,
        };
      });
    }
    if (mode === "extract") {
      if (effectiveExtractPages.length === 0) return [];
      return [
        {
          index: 1,
          filename: `${safePrefix}_extracted.pdf`,
          pages: effectiveExtractPages,
          label: `${effectiveExtractPages.length} selected page(s)`,
        },
      ];
    }
    if (mode === "individual") {
      const pad = Math.max(3, String(totalPages).length);
      return Array.from({ length: totalPages }, (_, i) => ({
        index: i + 1,
        filename: `${safePrefix}_page_${String(i + 1).padStart(pad, "0")}.pdf`,
        pages: [i + 1],
        label: `Page ${i + 1}`,
      }));
    }
    if (mode === "interval") {
      const step = Math.max(1, interval);
      const out: PlannedOutput[] = [];
      for (let start = 1, idx = 1; start <= totalPages; start += step, idx++) {
        const end = Math.min(start + step - 1, totalPages);
        const pages = Array.from({ length: end - start + 1 }, (_, k) => start + k);
        out.push({
          index: idx,
          filename: `${safePrefix}_part_${idx}.pdf`,
          pages,
          label: start === end ? `Page ${start}` : `Pages ${start}–${end}`,
        });
      }
      return out;
    }
    return [];
  }, [totalPages, prefix, mode, ranges, rangeValidation.errors.length, effectiveExtractPages, interval]);

  const handleSplit = async () => {
    if (!pdfFile || !pdfBytes) return;
    if (mode === "ranges" && rangeValidation.errors.length > 0) {
      setError(rangeValidation.errors[0]);
      return;
    }
    if (mode === "extract") {
      if (manualExtractParsed.error) {
        setError(manualExtractParsed.error);
        return;
      }
      if (effectiveExtractPages.length === 0) {
        setError("Select at least one page to extract.");
        return;
      }
    }
    if (plannedOutputs.length === 0) {
      setError("Nothing to split. Check your configuration.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      setStage("Reading document...");
      const srcDoc = await PDFDocument.load(pdfBytes);

      setStage("Creating output PDFs...");
      const generated: GeneratedOutput[] = [];
      for (const item of plannedOutputs) {
        const outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(
          srcDoc,
          item.pages.map((p) => p - 1)
        );
        copied.forEach((p) => outDoc.addPage(p));
        const outBytes = await outDoc.save();
        const blob = new Blob([new Uint8Array(outBytes)], { type: "application/pdf" });
        generated.push({
          filename: item.filename,
          label: item.label,
          pageCount: item.pages.length,
          size: blob.size,
          url: URL.createObjectURL(blob),
        });
      }

      setResults(generated);

      // If multiple files, also prepare ZIP via backend
      if (generated.length > 1) {
        setZipBusy(true);
        try {
          const backendMode = mode === "ranges" ? "ranges" : mode === "interval" ? "interval" : "individual";
          const pagesOpt =
            mode === "ranges"
              ? ranges.map((r) => `${r.start}-${r.end}`).join(";")
              : undefined;
          const job = await createJob("split-pdf", [pdfFile], {
            mode: backendMode,
            pages: pagesOpt,
            interval,
            prefix,
          });
          let final = await getJob(job.job_id);
          while (final.status === "queued" || final.status === "processing") {
            await new Promise((r) => setTimeout(r, 700));
            final = await getJob(job.job_id);
          }
          if (final.status === "done" && final.download_url) {
            setZipUrl(downloadUrl(final.download_url));
          }
        } catch {
          // Individual downloads still work even if ZIP fails
        } finally {
          setZipBusy(false);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to split PDF.");
    } finally {
      setBusy(false);
      setStage("");
    }
  };

  const resetWorkspace = () => {
    results?.forEach((r) => URL.revokeObjectURL(r.url));
    setPdfFile(null);
    setPdfBytes(null);
    setTotalPages(0);
    setThumbnails({});
    setResults(null);
    setZipUrl(null);
    setError(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/tools" className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[color:var(--editor-muted)] hover:text-[color:var(--editor-accent-text)]">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to PDF Tools
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--editor-active)] text-[color:var(--editor-accent-text)]">
              <Scissors className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[color:var(--editor-text)] sm:text-3xl">Split PDF</h1>
              <p className="text-sm text-[color:var(--editor-muted)]">Separate PDF pages into multiple files in seconds.</p>
            </div>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/30 px-3 py-1 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" /> Your files are processed securely.
        </div>
      </div>

      {/* Upload Area */}
      {!pdfFile && (
        <div
          {...dropzone.getRootProps()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-12 text-center transition ${
            dropzone.isDragActive ? "border-rose-500 bg-[var(--editor-active)]" : "border-[color:var(--editor-border)] bg-[var(--editor-panel)] hover:border-rose-400"
          }`}
        >
          <input {...dropzone.getInputProps()} />
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--editor-active)] text-[color:var(--editor-accent-text)]">
            <FileUp className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-semibold text-[color:var(--editor-text)]">Select PDF files</h2>
          <p className="mt-1 text-sm text-[color:var(--editor-muted)]">Or drop your PDF here</p>
          <button
            type="button"
            className="mt-5 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Select PDF file
          </button>
          <p className="mt-3 text-xs text-[color:var(--editor-muted)]">Supported format: PDF • Max size: 512 MB</p>
          {error && <p className="mt-4 rounded-xl bg-[var(--editor-active)] px-4 py-2 text-xs font-medium text-[color:var(--editor-accent-text)]">{error}</p>}
        </div>
      )}

      {/* Results Screen */}
      {pdfFile && results && (
        <div className="rounded-2xl border border-[color:var(--editor-border)] bg-[var(--editor-panel)] p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[color:var(--editor-border)] pb-5">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              <div>
                <h2 className="text-xl font-bold text-[color:var(--editor-text)]">Your PDF has been split successfully!</h2>
                <p className="text-sm text-[color:var(--editor-muted)]">
                  {pdfFile.name} ({totalPages} pages) → {results.length} output file(s)
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {results.length > 1 && (
                zipUrl ? (
                  <a
                    href={zipUrl}
                    download={`${prefix}-split.zip`}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
                  >
                    <FileArchive className="h-4 w-4" /> Download All (ZIP)
                  </a>
                ) : zipBusy ? (
                  <span className="inline-flex items-center gap-2 rounded-xl bg-[var(--editor-surface)] px-4 py-2.5 text-sm font-medium text-[color:var(--editor-muted)]">
                    <Loader2 className="h-4 w-4 animate-spin" /> Preparing ZIP...
                  </span>
                ) : null
              )}
              <button
                type="button"
                onClick={resetWorkspace}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[color:var(--editor-border)] px-4 py-2.5 text-sm font-medium text-[color:var(--editor-text)] hover:bg-[var(--editor-surface)]"
              >
                <RefreshCw className="h-4 w-4" /> Split another PDF
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((res, idx) => (
              <div key={idx} className="flex items-center justify-between rounded-xl border border-[color:var(--editor-border)] p-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <FileText className="h-5 w-5 shrink-0 text-[color:var(--editor-accent-text)]" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[color:var(--editor-text)]">{res.filename}</p>
                    <p className="text-xs text-[color:var(--editor-muted)]">
                      {res.label} • {formatBytes(res.size)}
                    </p>
                  </div>
                </div>
                <a
                  href={res.url}
                  download={res.filename}
                  className="ml-2 shrink-0 rounded-lg bg-[var(--editor-surface)] p-2 text-[color:var(--editor-text)] hover:bg-[var(--editor-active)] hover:text-[color:var(--editor-accent-text)]"
                  title={`Download ${res.filename}`}
                >
                  <Download className="h-4 w-4" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Two-Column Workspace */}
      {pdfFile && !results && (
        <div className="grid min-w-0 gap-6 lg:grid-cols-12 [&>*]:min-w-0">
          {/* LEFT: PDF Info + Thumbnails */}
          <div className="space-y-4 rounded-2xl border border-[color:var(--editor-border)] bg-[var(--editor-panel)] p-4 shadow-sm lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--editor-border)] pb-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[color:var(--editor-text)]">{pdfFile.name}</p>
                <p className="text-xs text-[color:var(--editor-muted)]">
                  Pages: {totalPages} • Size: {formatBytes(pdfFile.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={resetWorkspace}
                className="inline-flex items-center gap-1 rounded-lg border border-[color:var(--editor-border)] px-2.5 py-1 text-xs font-medium text-[color:var(--editor-muted)] hover:bg-[var(--editor-surface)]"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            </div>

            {/* Selection Toolbar */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => { setSelectedPages(Array.from({ length: totalPages }, (_, i) => i + 1)); setMode("extract"); }} className="rounded-lg border border-[color:var(--editor-border)] px-2 py-1 text-xs font-medium text-[color:var(--editor-text)] hover:bg-[var(--editor-surface)]">Select All</button>
              <button type="button" onClick={() => setSelectedPages([])} className="rounded-lg border border-[color:var(--editor-border)] px-2 py-1 text-xs font-medium text-[color:var(--editor-text)] hover:bg-[var(--editor-surface)]">Deselect</button>
              <button type="button" onClick={() => { setSelectedPages((prev) => Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => !prev.includes(p))); setMode("extract"); }} className="rounded-lg border border-[color:var(--editor-border)] px-2 py-1 text-xs font-medium text-[color:var(--editor-text)] hover:bg-[var(--editor-surface)]">Invert</button>
              <button type="button" onClick={() => { setSelectedPages(Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p % 2 === 1)); setMode("extract"); }} className="rounded-lg border border-[color:var(--editor-border)] px-2 py-1 text-xs font-medium text-[color:var(--editor-text)] hover:bg-[var(--editor-surface)]">Odd</button>
              <button type="button" onClick={() => { setSelectedPages(Array.from({ length: totalPages }, (_, i) => i + 1).filter((p) => p % 2 === 0)); setMode("extract"); }} className="rounded-lg border border-[color:var(--editor-border)] px-2 py-1 text-xs font-medium text-[color:var(--editor-text)] hover:bg-[var(--editor-surface)]">Even</button>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={jumpPage}
                onChange={(e) => setJumpPage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const p = Number(jumpPage);
                    if (p >= 1 && p <= totalPages) setPreviewPage(p);
                  }
                }}
                placeholder="Go to page..."
                className="ml-auto w-28 rounded-lg border border-[color:var(--editor-border)] px-2 py-1 text-xs"
              />
            </div>

            {/* Thumbnail Grid */}
            <div className="grid max-h-[540px] grid-cols-3 gap-3 overflow-y-auto pr-1 sm:grid-cols-4">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                const isSelected = selectedPages.includes(pageNum);
                return (
                  <div
                    key={pageNum}
                    onClick={(e) => handleThumbClick(pageNum, e)}
                    className={`group relative cursor-pointer rounded-xl border-2 p-1.5 transition ${
                      isSelected ? "border-rose-600 bg-[var(--editor-active)]" : "border-[color:var(--editor-border)] hover:border-[color:var(--editor-border)]"
                    }`}
                  >
                    <div className="aspect-[3/4] overflow-hidden rounded-lg bg-[var(--editor-surface)]">
                      {thumbnails[pageNum] ? (
                        <img src={thumbnails[pageNum]} alt={`Page ${pageNum}`} className="h-full w-full object-contain" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-[color:var(--editor-muted)]">
                          {loadingThumbs ? "..." : `P.${pageNum}`}
                        </div>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between px-1">
                      <span className="text-xs font-medium text-[color:var(--editor-text)]">{pageNum}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewPage(pageNum);
                        }}
                        className="text-[11px] text-[color:var(--editor-muted)] hover:text-[color:var(--editor-accent-text)]"
                      >
                        Zoom
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Modes + Output Preview + Split Button */}
          <div className="space-y-4 rounded-2xl border border-[color:var(--editor-border)] bg-[var(--editor-panel)] p-5 shadow-sm lg:col-span-5">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "ranges", label: "Custom Ranges" },
                  { id: "extract", label: "Extract Pages" },
                  { id: "individual", label: "Every Page" },
                  { id: "interval", label: "By Intervals" },
                ] as { id: SplitMode; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    mode === tab.id
                      ? "border-rose-600 bg-[var(--editor-active)] text-[color:var(--editor-accent-text)]"
                      : "border-[color:var(--editor-border)] text-[color:var(--editor-muted)] hover:bg-[var(--editor-surface)]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Mode 1: Custom Ranges */}
            {mode === "ranges" && (
              <div className="space-y-2.5">
                {ranges.map((r, idx) => (
                  <div key={r.id} className="flex items-center gap-2">
                    <span className="w-14 text-xs font-medium text-[color:var(--editor-muted)]">Range {idx + 1}</span>
                    <input
                      type="number"
                      min={1}
                      max={totalPages}
                      value={r.start}
                      onChange={(e) =>
                        setRanges((prev) =>
                          prev.map((item) => (item.id === r.id ? { ...item, start: Number(e.target.value) || 1 } : item))
                        )
                      }
                      className="min-w-0 w-20 rounded-lg border border-[color:var(--editor-border)] px-2 py-1 text-sm"
                    />
                    <span className="text-xs text-[color:var(--editor-muted)]">to</span>
                    <input
                      type="number"
                      min={1}
                      max={totalPages}
                      value={r.end}
                      onChange={(e) =>
                        setRanges((prev) =>
                          prev.map((item) => (item.id === r.id ? { ...item, end: Number(e.target.value) || 1 } : item))
                        )
                      }
                      className="min-w-0 w-20 rounded-lg border border-[color:var(--editor-border)] px-2 py-1 text-sm"
                    />
                    {ranges.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setRanges((prev) => prev.filter((item) => item.id !== r.id))}
                        className="ml-auto text-[color:var(--editor-muted)] hover:text-[color:var(--editor-accent-text)]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setRanges((prev) => [
                      ...prev,
                      { id: `r${Date.now()}`, start: 1, end: totalPages },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[color:var(--editor-border)] px-3 py-1.5 text-xs font-medium text-[color:var(--editor-text)] hover:bg-[var(--editor-surface)]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Range
                </button>
                {rangeValidation.hasOverlap && (
                  <p className="text-xs text-amber-600">Note: Some ranges overlap.</p>
                )}
              </div>
            )}

            {/* Mode 2: Extract Selected Pages */}
            {mode === "extract" && (
              <div className="space-y-2.5">
                <p className="text-xs text-[color:var(--editor-muted)]">
                  Click thumbnails on the left (Shift+Click for range) or enter pages below:
                </p>
                <input
                  type="text"
                  value={manualExtract}
                  onChange={(e) => setManualExtract(e.target.value)}
                  placeholder="e.g. 1, 3, 5, 8-12"
                  className="w-full rounded-xl border border-[color:var(--editor-border)] px-3 py-2 text-sm"
                />
                <label className="flex items-center gap-2 text-xs text-[color:var(--editor-muted)]">
                  <input
                    type="checkbox"
                    checked={sortExtracted}
                    onChange={(e) => setSortExtracted(e.target.checked)}
                    className="accent-rose-600"
                  />
                  Sort extracted pages in ascending order
                </label>
              </div>
            )}

            {/* Mode 3: Split Every Page */}
            {mode === "individual" && (
              <div className="rounded-xl bg-[var(--editor-surface)] p-3 text-xs text-[color:var(--editor-muted)]">
                Creates <strong>{totalPages}</strong> separate PDF files (one per page).
                {totalPages > 50 && (
                  <p className="mt-1 text-amber-700">Large document: generating many files may take a moment.</p>
                )}
              </div>
            )}

            {/* Mode 4: Split by Intervals */}
            {mode === "interval" && (
              <div className="flex items-center gap-3">
                <span className="text-sm text-[color:var(--editor-text)]">Split every</span>
                <input
                  type="number"
                  min={1}
                  max={totalPages}
                  value={interval}
                  onChange={(e) => setIntervalVal(Math.max(1, Number(e.target.value) || 1))}
                  className="w-20 rounded-xl border border-[color:var(--editor-border)] px-3 py-1.5 text-sm"
                />
                <span className="text-sm text-[color:var(--editor-text)]">pages</span>
              </div>
            )}

            {/* Live Output Preview */}
            <div className="rounded-xl border border-[color:var(--editor-border)] bg-[var(--editor-surface)] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-[color:var(--editor-muted)]">Output Preview</span>
                <span className="text-xs font-medium text-[color:var(--editor-text)]">{plannedOutputs.length} file(s)</span>
              </div>
              <div className="max-h-36 space-y-1 overflow-y-auto text-xs text-[color:var(--editor-muted)]">
                {plannedOutputs.slice(0, 12).map((o) => (
                  <div key={o.index} className="flex justify-between">
                    <span className="truncate font-medium text-[color:var(--editor-text)]">{o.filename}</span>
                    <span className="ml-2 shrink-0 text-[color:var(--editor-muted)]">{o.label}</span>
                  </div>
                ))}
                {plannedOutputs.length > 12 && (
                  <p className="text-[color:var(--editor-muted)]">...and {plannedOutputs.length - 12} more file(s)</p>
                )}
              </div>
            </div>

            {/* Advanced Settings */}
            <div className="rounded-xl border border-[color:var(--editor-border)] p-3">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex w-full items-center justify-between text-xs font-semibold text-[color:var(--editor-text)]"
              >
                <span>Advanced Settings</span>
                {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showAdvanced && (
                <div className="mt-2.5 space-y-2">
                  <label className="block text-xs text-[color:var(--editor-muted)]">
                    Output filename prefix
                    <input
                      type="text"
                      value={prefix}
                      onChange={(e) => setPrefix(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[color:var(--editor-border)] px-2.5 py-1.5 text-sm"
                    />
                  </label>
                </div>
              )}
            </div>

            {error && <p className="rounded-xl bg-[var(--editor-active)] px-3 py-2 text-xs font-medium text-[color:var(--editor-accent-text)]">{error}</p>}

            <button
              type="button"
              disabled={busy}
              onClick={handleSplit}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />}
              {busy ? stage || "Splitting..." : "Split PDF"}
            </button>
          </div>
        </div>
      )}

      {pdfFile && pdfBytes && (
        <OpenInEditorCard file={pdfFile} disabled={busy || !plannedOutputs.length}
          prepare={async () => {
            const source = await PDFDocument.load(pdfBytes);
            const output = await PDFDocument.create();
            const pages = plannedOutputs.flatMap(part => part.pages);
            for (const item of await output.copyPages(source, pages.map(n => n - 1))) output.addPage(item);
            return new File([new Uint8Array(await output.save())], `${prefix}-split.pdf`, { type: "application/pdf" });
          }}
        />
      )}

      {/* Large Page Preview Modal */}
      {previewPage !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setPreviewPage(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-[var(--editor-panel)] p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-[color:var(--editor-text)]">
                Page {previewPage} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Zoom out" onClick={() => setPreviewZoom((z) => Math.max(0.5, z - 0.25))} className="rounded-lg border border-[color:var(--editor-border)] p-1.5"><ZoomOut className="h-4 w-4" /></button>
                <button type="button" aria-label="Zoom in" onClick={() => setPreviewZoom((z) => Math.min(2, z + 0.25))} className="rounded-lg border border-[color:var(--editor-border)] p-1.5"><ZoomIn className="h-4 w-4" /></button>
                <button type="button" disabled={previewPage <= 1} aria-label="Previous page" onClick={() => setPreviewPage((p) => (p ? p - 1 : 1))} className="rounded-lg border border-[color:var(--editor-border)] p-1.5 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
                <button type="button" disabled={previewPage >= totalPages} aria-label="Next page" onClick={() => setPreviewPage((p) => (p ? p + 1 : 1))} className="rounded-lg border border-[color:var(--editor-border)] p-1.5 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
                <button type="button" aria-label="Close preview" onClick={() => setPreviewPage(null)} className="rounded-lg border border-[color:var(--editor-border)] p-1.5"><X className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-[var(--editor-surface)] p-4">
              {thumbnails[previewPage] ? (
                <img
                  src={thumbnails[previewPage]}
                  alt={`Page ${previewPage}`}
                  style={{ transform: `scale(${previewZoom})` }}
                  className="max-h-[70vh] object-contain transition-transform"
                />
              ) : (
                <span className="text-sm text-[color:var(--editor-muted)]">Preview not rendered yet.</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
