"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  CheckCircle2,
  Download,
  Highlighter,
  Image as ImageIcon,
  Loader2,
  Minus,
  MousePointer2,
  Pencil,
  Redo2,
  Square,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  XCircle,
} from "lucide-react";
import UploadDropzone from "@/components/UploadDropzone";
import { createJob, downloadUrl, formatBytes, getJob, type Job } from "@/lib/api";

type Point = { x: number; y: number };
type Tool = "select" | "text" | "rect" | "line" | "highlight" | "freehand" | "annotation" | "image";

type Operation = {
  type: Tool;
  page: number;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  text?: string;
  size?: number;
  color?: string;
  points?: Point[];
  image?: number;
};

type Phase = "idle" | "uploading" | "queued" | "processing" | "done" | "error";

const SCALE = 1.4;
const TOOLS: { key: Tool; label: string; icon: typeof MousePointer2 }[] = [
  { key: "select", label: "Select", icon: MousePointer2 },
  { key: "text", label: "Text", icon: Type },
  { key: "rect", label: "Rectangle", icon: Square },
  { key: "line", label: "Line", icon: Minus },
  { key: "highlight", label: "Highlight", icon: Highlighter },
  { key: "freehand", label: "Draw", icon: Pencil },
  { key: "annotation", label: "Note", icon: StickyNote },
  { key: "image", label: "Image", icon: ImageIcon },
];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export default function PdfEditor() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [images, setImages] = useState<File[]>([]);
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [redoStack, setRedoStack] = useState<Operation[]>([]);
  const [draft, setDraft] = useState<Operation | null>(null);
  const [tool, setTool] = useState<Tool>("text");
  const [color, setColor] = useState("#E63946");
  const [fontSize, setFontSize] = useState(14);
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [jobId, setJobId] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isBusy = phase === "uploading" || phase === "queued" || phase === "processing";

  useEffect(() => {
    if (!pdfFile) {
      setDocument(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const loaded = await pdfjs.getDocument({ data: await pdfFile.arrayBuffer() }).promise;
      if (cancelled) return;
      setDocument(loaded);
      setPageCount(loaded.numPages);
      setPage(1);
      setOperations([]);
      setRedoStack([]);
    })().catch(() => setError("This PDF could not be opened."));
    return () => {
      cancelled = true;
    };
  }, [pdfFile]);

  useEffect(() => {
    if (!document || !canvasRef.current) return;
    let cancelled = false;
    (async () => {
      const pdfPage = await document.getPage(page);
      const viewport = pdfPage.getViewport({ scale: SCALE });
      const canvas = canvasRef.current!;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      setCanvasSize({ width: canvas.width, height: canvas.height });
      const context = canvas.getContext("2d");
      if (!context) return;
      await pdfPage.render({ canvasContext: context, viewport }).promise;
      if (cancelled) return;
    })().catch(() => setError("A page could not be rendered."));
    return () => {
      cancelled = true;
    };
  }, [document, page]);

  useEffect(() => {
    if (!jobId || (phase !== "queued" && phase !== "processing")) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const current = await getJob(jobId);
        if (cancelled) return;
        setJob(current);
        if (current.status === "done") {
          setPhase("done");
          window.clearInterval(timer);
        } else if (current.status === "error") {
          setError(current.error || "Editing failed.");
          setPhase("error");
          window.clearInterval(timer);
        } else {
          setPhase(current.status);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(errorMessage(cause));
          setPhase("error");
          window.clearInterval(timer);
        }
      }
    }, 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [jobId, phase]);

  const addOperation = useCallback((operation: Operation) => {
    setOperations((current) => [...current, operation]);
    setRedoStack([]);
  }, []);

  function pointFromEvent(event: React.PointerEvent<HTMLDivElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, (event.clientX - rect.left) / SCALE),
      y: Math.max(0, (event.clientY - rect.top) / SCALE),
    };
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!pdfFile || isBusy) return;
    const point = pointFromEvent(event);
    if (tool === "text" || tool === "annotation" || tool === "image") {
      if (tool === "image" && images.length === 0) {
        setError("Upload a signature/image first.");
        return;
      }
      addOperation({
        type: tool,
        page,
        x: point.x,
        y: point.y,
        x2: point.x + (tool === "image" ? 150 : 200),
        y2: point.y + (tool === "image" ? 60 : 34),
        text,
        size: fontSize,
        color,
        image: tool === "image" ? 0 : undefined,
      });
      return;
    }
    if (tool === "select") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraft({
      type: tool,
      page,
      x: point.x,
      y: point.y,
      x2: point.x,
      y2: point.y,
      color,
      size: fontSize,
      points: tool === "freehand" ? [point] : undefined,
    });
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!draft) return;
    const point = pointFromEvent(event);
    setDraft((current) =>
      current
        ? {
            ...current,
            x2: point.x,
            y2: point.y,
            points: current.points ? [...current.points, point] : undefined,
          }
        : null,
    );
  }

  function onPointerUp() {
    if (!draft) return;
    const width = Math.abs((draft.x2 ?? draft.x) - draft.x);
    const height = Math.abs((draft.y2 ?? draft.y) - draft.y);
    if (draft.type === "freehand" ? (draft.points?.length ?? 0) > 1 : width > 3 || height > 3) {
      addOperation({ ...draft, text });
    }
    setDraft(null);
  }

  function undo() {
    if (operations.length === 0) return;
    const last = operations[operations.length - 1];
    setOperations((current) => current.slice(0, -1));
    setRedoStack((current) => [...current, last]);
  }

  function redo() {
    if (redoStack.length === 0) return;
    const last = redoStack[redoStack.length - 1];
    setRedoStack((current) => current.slice(0, -1));
    setOperations((current) => [...current, last]);
  }

  function renderOperation(operation: Operation, index: number) {
    if (operation.page !== page) return null;
    const x = operation.x * SCALE;
    const y = operation.y * SCALE;
    const x2 = (operation.x2 ?? operation.x) * SCALE;
    const y2 = (operation.y2 ?? operation.y) * SCALE;
    const stroke = operation.color || color;

    if (operation.type === "text") {
      return (
        <text key={index} x={x} y={y + (operation.size || fontSize) * SCALE} fill={stroke} fontSize={(operation.size || fontSize) * SCALE} fontFamily="sans-serif">
          {operation.text || "Text"}
        </text>
      );
    }
    if (operation.type === "rect") {
      return <rect key={index} x={Math.min(x, x2)} y={Math.min(y, y2)} width={Math.abs(x2 - x)} height={Math.abs(y2 - y)} fill="none" stroke={stroke} strokeWidth={2} />;
    }
    if (operation.type === "line") {
      return <line key={index} x1={x} y1={y} x2={x2} y2={y2} stroke={stroke} strokeWidth={2} />;
    }
    if (operation.type === "highlight") {
      return <rect key={index} x={Math.min(x, x2)} y={Math.min(y, y2)} width={Math.abs(x2 - x)} height={Math.abs(y2 - y)} fill="#FFE066" opacity={0.45} />;
    }
    if (operation.type === "freehand") {
      const points = (operation.points || []).map((p) => `${p.x * SCALE},${p.y * SCALE}`).join(" ");
      return <polyline key={index} points={points} fill="none" stroke={stroke} strokeWidth={2.5} strokeLinecap="round" />;
    }
    if (operation.type === "annotation") {
      return <rect key={index} x={x} y={y} width={Math.max(24, x2 - x)} height={Math.max(24, y2 - y)} fill="#FFE9A8" stroke="#C9A227" strokeWidth={1.5} />;
    }
    if (operation.type === "image") {
      return <rect key={index} x={x} y={y} width={Math.max(40, x2 - x)} height={Math.max(30, y2 - y)} fill="#E63946" opacity={0.2} stroke="#E63946" strokeDasharray="4" />;
    }
    return null;
  }

  async function process() {
    if (isBusy || !pdfFile) return;
    if (operations.length === 0) {
      setError("Add at least one annotation before processing.");
      return;
    }
    setError(null);
    setJob(null);
    setPhase("uploading");
    try {
      const created = await createJob("edit-pdf", [pdfFile, ...images], { operations });
      setJobId(created.job_id);
      setPhase("queued");
    } catch (cause) {
      setError(errorMessage(cause));
      setPhase("error");
    }
  }

  return (
    <>
      <section className="border-b border-line bg-surface px-4 py-12 dark:border-night-border dark:bg-night-panel sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">Edit PDF</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink dark:text-[#FF8A93] sm:text-4xl">Edit PDF</h1>
          <p className="mt-2 max-w-2xl text-muted dark:text-night-muted">
            Add text, shapes, highlights, freehand marks, notes and images. Existing page content is
            kept as a rendered background — new content is overlaid on top.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <div className="space-y-5">
            <div className="rounded-2xl border border-line bg-white p-5 shadow-card dark:border-night-border dark:bg-night-panel">
              <h2 className="text-sm font-semibold text-ink dark:text-night-text">1. Choose a PDF</h2>
              <div className="mt-3">
                <UploadDropzone
                  accept={["application/pdf", ".pdf"]}
                  multiple={false}
                  files={pdfFile ? [pdfFile] : []}
                  onFiles={(files) => { setPdfFile(files[0] ?? null); setError(null); }}
                  onRemove={() => { setPdfFile(null); setDocument(null); }}
                  disabled={isBusy}
                />
              </div>
              <h2 className="mt-6 text-sm font-semibold text-ink dark:text-night-text">Images (optional)</h2>
              <div className="mt-3">
                <UploadDropzone
                  accept={["image/jpeg", "image/png", ".jpg", ".jpeg", ".png"]}
                  multiple
                  files={images}
                  onFiles={(files) => setImages((current) => [...current, ...files])}
                  onRemove={(index) => setImages((current) => current.filter((_, i) => i !== index))}
                  disabled={isBusy}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-white p-5 shadow-card dark:border-night-border dark:bg-night-panel">
              <h2 className="text-sm font-semibold text-ink dark:text-night-text">2. Tools</h2>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {TOOLS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTool(item.key)}
                    disabled={isBusy}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      tool === item.key
                        ? "border-primary bg-primary-soft text-primary dark:bg-primary/20 dark:text-[#FF8A93]"
                        : "border-line text-muted hover:border-primary hover:text-primary dark:border-night-border dark:text-night-muted"
                    }`}
                  >
                    <item.icon size={16} /> {item.label}
                  </button>
                ))}
              </div>

              <label className="mt-5 block text-sm font-medium text-ink dark:text-night-text">
                Text / note content
                <input
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Type text to insert"
                  disabled={isBusy}
                  className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm dark:border-night-border dark:bg-night-elevated"
                />
              </label>
              <div className="mt-4 flex items-center gap-4">
                <label className="text-sm text-ink dark:text-night-text">
                  Colour
                  <input type="color" value={color} onChange={(event) => setColor(event.target.value)} className="ml-2 h-8 w-10 rounded border border-line bg-transparent dark:border-night-border" />
                </label>
                <label className="text-sm text-ink dark:text-night-text">
                  Size
                  <input type="number" min={6} max={72} value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} className="ml-2 w-16 rounded-lg border border-line bg-white px-2 py-1 dark:border-night-border dark:bg-night-elevated" />
                </label>
              </div>
              <div className="mt-5 flex gap-2">
                <button type="button" onClick={undo} disabled={operations.length === 0} className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-medium text-ink disabled:opacity-40 dark:border-night-border dark:text-night-text"><Undo2 size={15} /> Undo</button>
                <button type="button" onClick={redo} disabled={redoStack.length === 0} className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-medium text-ink disabled:opacity-40 dark:border-night-border dark:text-night-text"><Redo2 size={15} /> Redo</button>
                <button type="button" onClick={() => { setOperations([]); setRedoStack([]); }} disabled={operations.length === 0} className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-medium text-danger disabled:opacity-40 dark:border-night-border"><Trash2 size={15} /> Clear</button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-5 shadow-card dark:border-night-border dark:bg-night-panel">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink dark:text-night-text">
                Page {page} of {pageCount || "—"}
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="rounded-lg border border-line px-3 py-1.5 text-sm disabled:opacity-40 dark:border-night-border dark:text-night-text">Previous</button>
                <button type="button" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={page >= pageCount} className="rounded-lg border border-line px-3 py-1.5 text-sm disabled:opacity-40 dark:border-night-border dark:text-night-text">Next</button>
              </div>
            </div>

            <div className="mt-4 overflow-auto rounded-xl border border-line bg-surface p-3 dark:border-night-border dark:bg-night-bg">
              {!pdfFile ? (
                <p className="py-20 text-center text-sm text-muted">Upload a PDF to start editing.</p>
              ) : (
                <div className="relative mx-auto w-max">
                  <canvas ref={canvasRef} className="block rounded bg-white shadow" />
                  <div
                    className="absolute left-0 top-0 touch-none"
                    style={{ width: canvasSize.width, height: canvasSize.height }}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                  >
                    <svg width="100%" height="100%" className="pointer-events-none absolute left-0 top-0">
                      {operations.map(renderOperation)}
                      {draft && renderOperation(draft, -1)}
                    </svg>
                  </div>
                </div>
              )}
            </div>

            <p className="mt-3 text-xs text-muted dark:text-night-muted">
              {operations.length} annotation{operations.length === 1 ? "" : "s"} added. Click on the page with the selected tool.
            </p>

            <button type="button" onClick={process} disabled={isBusy || !pdfFile} className="btn-primary mt-5 w-full">
              {isBusy ? <><Loader2 size={17} className="animate-spin" /> Working…</> : <>Apply edits &amp; save PDF</>}
            </button>

            {isBusy && (
              <p className="mt-3 text-sm text-muted dark:text-night-muted" role="status">
                {phase === "uploading" ? "Uploading…" : phase === "queued" ? "Queued…" : "Applying annotations…"}
              </p>
            )}
            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
                <XCircle size={17} className="mt-0.5 shrink-0" /> {error}
              </div>
            )}
            {phase === "done" && job && (
              <div className="mt-4 rounded-xl border border-success/30 bg-success/5 px-5 py-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-success"><CheckCircle2 size={18} /> Your edited PDF is ready</p>
                <a href={job.download_url ? downloadUrl(job.download_url) : "#"} download className="btn-primary mt-3">
                  <Download size={17} /> Download edited.pdf ({formatBytes(job.size ?? 0)})
                </a>
              </div>
            )}
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-muted dark:text-night-muted">
          Need a simpler change? <Link href="/watermark-pdf" className="font-semibold text-primary hover:underline">Add a watermark</Link> or <Link href="/page-numbers" className="font-semibold text-primary hover:underline">add page numbers</Link>.
        </p>
      </section>
    </>
  );
}
