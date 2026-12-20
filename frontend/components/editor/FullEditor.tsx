"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  Eraser,
  FileText,
  Fullscreen,
  Highlighter,
  Image as ImageIcon,
  Keyboard,
  Languages,
  Loader2,
  Minus,
  Copy,
  MousePointer2,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Printer,
  Redo2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Square,
  StickyNote,
  X,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
  MoreHorizontal,
  ArrowUpRight,
} from "lucide-react";
import { defaults, canStyle, loadFont, type Formatting } from "@/lib/fonts";
import TextFormattingToolbar from "./TextFormattingToolbar";
import { textOperation } from "@/lib/textLayout";
import ThemeToggle from "@/components/ThemeToggle";
import UploadDropzone from "@/components/UploadDropzone";
import { useFileStore } from "@/components/FileStore";
import { createJob, downloadUrl, getJob, renderPage, type Job } from "@/lib/api";
import { translate, type Language, type MessageKey } from "@/lib/i18n";
import { newId, type EditorOp, type EditorTool } from "@/components/editor/types";

const EditorCanvas = dynamic(() => import("@/components/editor/EditorCanvas"), { ssr: false });

const TOOL_TABS: { key: string; label: MessageKey; tools: { key: EditorTool; label: MessageKey; icon: typeof MousePointer2 }[] }[] = [
  { key: "edit", label: "tabEdit", tools: [
    { key: "select", label: "select", icon: MousePointer2 },
    { key: "text", label: "text", icon: Type },
    { key: "textbox", label: "textBox", icon: FileText },
    { key: "eraser", label: "eraser", icon: Eraser },
  ] },
  { key: "annotate", label: "tabAnnotate", tools: [
    { key: "highlight", label: "highlight", icon: Highlighter },
    { key: "freehand", label: "draw", icon: Pencil },
    { key: "rect", label: "rectangle", icon: Square },
    { key: "circle", label: "circle", icon: Circle },
    { key: "arrow", label: "arrow", icon: ArrowUpRight },
    { key: "line", label: "line", icon: Minus },
    { key: "note", label: "note", icon: StickyNote },
  ] },
  { key: "insert", label: "tabInsert", tools: [
    { key: "image", label: "image", icon: ImageIcon },
  ] },
  { key: "pages", label: "tabPages", tools: [] },
  { key: "organize", label: "tabOrganize", tools: [] },
  { key: "view", label: "tabView", tools: [] },
];

type RotationMap = Record<number, number>;
type Snapshot = { operations: EditorOp[]; filename: string; rotations: RotationMap };

function parseRange(value: string, total: number): number[] {
  const result = new Set<number>();
  for (const part of value.split(",")) {
    const token = part.trim();
    if (!token) continue;
    if (/^\d+$/.test(token)) {
      const number = Number(token);
      if (number < 1 || number > total) throw new Error(`Page ${number} is outside the document.`);
      result.add(number);
    } else if (/^\d+\s*-\s*\d+$/.test(token)) {
      const [start, end] = token.split("-").map((item) => Number(item.trim()));
      if (start < 1 || end > total || start > end) throw new Error(`Invalid range: ${token}`);
      for (let number = start; number <= end; number += 1) result.add(number);
    } else {
      throw new Error(`Invalid range: ${token}`);
    }
  }
  if (result.size === 0) throw new Error("Enter at least one page.");
  return [...result].sort((a, b) => a - b);
}

export default function FullEditor() {
  const [language, setLanguage] = useState<Language>("en");
  const t = useCallback((key: MessageKey) => translate(language, key), [language]);

  const { editorFile: file, setEditorFile: setFile } = useFileStore();
  const [images, setImages] = useState<File[]>([]);
  const [imageElements, setImageElements] = useState<HTMLImageElement[]>([]);
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [pageSize, setPageSize] = useState({ width: 595, height: 842 });
  const [pageImage, setPageImage] = useState<HTMLImageElement | null>(null);
  const [thumbnails, setThumbnails] = useState<string[]>([]);
  const [zoom, setZoom] = useState(1);
  const [operations, setOperations] = useState<EditorOp[]>([]);
  const [rotations, setRotations] = useState<RotationMap>({});
  const [baseRotations, setBaseRotations] = useState<RotationMap>({});
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [rotationTarget, setRotationTarget] = useState("current");
  const [rangeText, setRangeText] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [past, setPast] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);
  const [filename, setFilename] = useState("Untitled document");
  const [tab, setTab] = useState("edit");
  const [tool, setTool] = useState<EditorTool>("select");
  const [textDefaults, setTextDefaults] = useState<Formatting>(defaults);
  const [drawer, setDrawer] = useState(false);
  const workspace = useRef<HTMLElement>(null);
  const clipboard = useRef<EditorOp | null>(null);
  const selected = operations.find(op => op.id === selectedId && op.page === page);
  const isText = selected?.type === "text" || selected?.type === "textbox";
  const formatting = isText ? selected : textDefaults;
  const showFormat = isText || tool === "text" || tool === "textbox";
  function changeFormat(patch: Formatting) {
    if (isText) updateOperation({ ...selected, ...patch });
    else setTextDefaults(current => ({ ...current, ...patch }));
  }
  function duplicate(op: EditorOp) {
    const copy = { ...op, id: newId(), x: op.x + 12, y: op.y + 12, page };
    addOperation(copy);
    setSelectedId(copy.id);
  }
  useEffect(() => { setSelectedId(null); setDrawer(false); }, [page, file]);

  const [saveStatus, setSaveStatus] = useState<"editing" | "saving" | "saved" | "failed">("saved");
  const [sessionId, setSessionId] = useState("");

  useEffect(() => {
    try {
      const existing = sessionStorage.getItem("changekaro-editor-session");
      const id = existing || crypto.randomUUID();
      if (!existing) sessionStorage.setItem("changekaro-editor-session", id);
      setSessionId(id);
    } catch { setSessionId(newId()); }
  }, []);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [phase, setPhase] = useState<"idle" | "uploading" | "queued" | "processing" | "done" | "error">("idle");
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const saveTimer = useRef<number | null>(null);
  const revision = useRef(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("changekaro-lang");
      if (saved === "hi") setLanguage("hi");
    } catch { /* storage blocked */ }
  }, []);

  const changeLanguage = (next: Language) => {
    setLanguage(next);
    try { localStorage.setItem("changekaro-lang", next); } catch { /* session only */ }
  };

  useEffect(() => {
    if (!file) {
      setPdfDocument(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const loaded = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
      if (cancelled) return;
      if (window.innerWidth < 768) setZoom(Math.min(1, (window.innerWidth - 36) / (await loaded.getPage(1)).getViewport({scale:1}).width));
      if (cancelled) return;
      setPageCount(loaded.numPages);
      setPage(1);
      const initial: RotationMap = {};
      for (let number = 1; number <= loaded.numPages; number += 1) {
        const pdfPage = await loaded.getPage(number);
        initial[number] = pdfPage.rotate;
      }
      if (cancelled) return;
      setPdfDocument(loaded);
      setBaseRotations(initial);
      setRotations(initial);
      setSelectedPages([]);
      setFilename(file.name.replace(/\.pdf$/i, ""));
      setOperations([]);
      setPast([]);
      setFuture([]);
    })().catch(() => setError("This PDF could not be opened."));
    return () => { cancelled = true; };
  }, [file]);

  useEffect(() => {
    if (!pdfDocument || !file) return;
    let cancelled = false;
    (async () => {
      const pdfPage = await pdfDocument.getPage(page);
      const rotation = rotations[page] ?? pdfPage.rotate;
      const viewport = pdfPage.getViewport({ scale: 1, rotation });
      if (cancelled) return;
      setPageSize({ width: viewport.width, height: viewport.height });

      const source = await renderPage(file, page, rotation, 1);
      if (cancelled) return;
      const image = new window.Image();
      image.src = source;
      await new Promise<void>((resolve) => {
        image.onload = () => resolve();
        image.onerror = () => resolve();
      });
      if (!cancelled) setPageImage(image);
    })().catch(() => { if (!cancelled) setError("A page could not be rendered."); });
    return () => { cancelled = true; };
  }, [pdfDocument, file, page, rotations]);

  useEffect(() => {
    if (!pdfDocument || !file) return;
    let cancelled = false;
    (async () => {
      const total = Math.min(pdfDocument.numPages, 60);
      const result: string[] = [];
      for (let number = 1; number <= total && !cancelled; number += 1) {
        const thumb = await renderPage(file, number, rotations[number] ?? baseRotations[number] ?? 0, 0.16);
        if (cancelled) return;
        result.push(thumb);
        setThumbnails([...result]);
      }
    })().catch(() => { if (!cancelled) setError("A page could not be rendered."); });
    return () => { cancelled = true; };
  }, [pdfDocument, file, rotations, baseRotations]);

  useEffect(() => {
    Promise.all(
      images.map(
        (image) =>
          new Promise<HTMLImageElement>((resolve, reject) => {
            const element = new window.Image();
            element.onload = () => resolve(element);
            element.onerror = reject;
            element.src = URL.createObjectURL(image);
          }),
      ),
    )
      .then(setImageElements)
      .catch(() => setImageElements([]));
  }, [images]);

  const commit = useCallback(
    (next: EditorOp[], nextFilename = filename, nextRotations = rotations) => {
      setJob(null);
      setPast((current) => [...current.slice(-49), { operations, filename, rotations }]);
      setFuture([]);
      setOperations(next);
      setFilename(nextFilename);
      setRotations(nextRotations);
      setSaveStatus("editing");
    },
    [operations, filename, rotations],
  );

  useEffect(() => {
    if (!sessionId || !pdfDocument) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    setSaveStatus("editing");
    saveTimer.current = window.setTimeout(() => {
      const current = ++revision.current;
      setSaveStatus("saving");
      try {
        localStorage.setItem(
          `changekaro-editor-${sessionId}`,
          JSON.stringify({ revision: current, operations, filename, page, rotations, savedAt: Date.now() }),
        );
        setSaveStatus("saved");
      } catch {
        setSaveStatus("failed");
      }
    }, 500);
    return () => { if (saveTimer.current) window.clearTimeout(saveTimer.current); };
  }, [operations, filename, page, rotations, sessionId, pdfDocument]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (saveStatus === "editing" || saveStatus === "failed") {
        event.preventDefault();
        event.returnValue = t("saveWarning");
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveStatus, t]);

  function undo() {
    if (past.length === 0) return;
    setJob(null);
    const previous = past[past.length - 1];
    setFuture((current) => [...current, { operations, filename, rotations }]);
    setPast((current) => current.slice(0, -1));
    setOperations(previous.operations);
    setFilename(previous.filename);
    setRotations(previous.rotations);
  }

  function redo() {
    if (future.length === 0) return;
    setJob(null);
    const next = future[future.length - 1];
    setPast((current) => [...current, { operations, filename, rotations }]);
    setFuture((current) => current.slice(0, -1));
    setOperations(next.operations);
    setFilename(next.filename);
    setRotations(next.rotations);
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const modifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (event.isComposing || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      const target = event.target as HTMLElement;
      const typing = target.matches("input, textarea, select") || target.isContentEditable;
      const shortcut = key === "b" ? "bold" : key === "i" ? "italic" : key === "u" ? "underline" : null;
      if (modifier && shortcut && showFormat && (!typing || target.matches("textarea[data-edit-text]"))) {
        event.preventDefault();
        const patch = { [shortcut]: !formatting[shortcut] };
        if (canStyle({ ...formatting, ...patch })) changeFormat(patch);
        return;
      }
      if (typing && !(modifier && key === "s")) return;
      if (modifier && isText && (key === "c" || key === "d") && !window.getSelection()?.toString()) {
        event.preventDefault();
        if (key === "c") clipboard.current = selected;
        else duplicate(selected);
      } else if (modifier && key === "v" && clipboard.current) {
        event.preventDefault();
        duplicate(clipboard.current);
      } else if (modifier && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (modifier && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      } else if (modifier && event.key.toLowerCase() === "s") {
        event.preventDefault();
        try {
          revision.current += 1;
          localStorage.setItem(
            `changekaro-editor-${sessionId}`,
            JSON.stringify({ revision: revision.current, operations, filename, page, rotations, savedAt: Date.now() }),
          );
          setSaveStatus("saved");
        } catch { setSaveStatus("failed"); }
      } else if (modifier && event.key.toLowerCase() === "f") {
        event.preventDefault();
        (document.getElementById("editor-search") as HTMLInputElement | null)?.focus();
      } else if ((event.key === "Delete" || event.key === "Backspace") && selected) {
        event.preventDefault();
        commit(operations.filter((operation) => operation.id !== selectedId));
        setSelectedId(null);
      } else if (event.key === "Escape") {
        setShowShortcuts(false); setDrawer(false); setShowMore(false);
        setTool("select");
        setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [operations, filename, page, rotations, past, future, selectedId, sessionId, commit, tool, formatting, selected]);

  function updateOperation(operation: EditorOp) {
    commit(operations.map((item) => (item.id === operation.id ? operation : item)));
  }

  function addOperation(operation: EditorOp) {
    commit([...operations, { ...operation, page }]);
    if (operation.type === "text" || operation.type === "textbox") setTool("select");
  }

  function targetPages(): number[] {
    switch (rotationTarget) {
      case "selected":
        return selectedPages.length ? selectedPages : [page];
      case "all":
        return Array.from({ length: pageCount }, (_, index) => index + 1);
      case "odd":
        return Array.from({ length: pageCount }, (_, index) => index + 1).filter((number) => number % 2 === 1);
      case "even":
        return Array.from({ length: pageCount }, (_, index) => index + 1).filter((number) => number % 2 === 0);
      case "range":
        return parseRange(rangeText, pageCount);
      default:
        return [page];
    }
  }

  function rotateBy(delta: number, absolute?: number) {
    if (!pageCount) return;
    try {
      const pages = targetPages();
      const next = { ...rotations };
      for (const number of pages) {
        const base = baseRotations[number] ?? 0;
        const current = next[number] ?? base;
        next[number] = absolute !== undefined ? absolute : (current + delta + 360) % 360;
      }
      setError(null);
      commit(operations, filename, next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Invalid page selection.");
    }
  }

  function safeTargetPages(): number[] {
    try {
      return targetPages();
    } catch {
      return [];
    }
  }

  function togglePageSelection(number: number) {
    setRotationTarget("selected");
    setSelectedPages((current) =>
      current.includes(number) ? current.filter((item) => item !== number) : [...current, number].sort((a, b) => a - b),
    );
  }

  function toBackendOperations(): Record<string, unknown>[] {
    return operations
      .map((operation) => {
        if (operation.type === "text" || operation.type === "textbox") return textOperation(operation);
        const common = {
          page: operation.page,
          x: Math.round(operation.x),
          y: Math.round(operation.y),
          x2: Math.round((operation.x2 ?? operation.x + (operation.width || 100))),
          y2: Math.round((operation.y2 ?? operation.y + (operation.height || 40))),
          text: operation.text ?? "",
          size: operation.fontSize || 16,
          color: operation.color || "#242424",
        };
        const mapping: Record<string, string> = {
          rect: "rect", circle: "circle", arrow: "arrow",
          line: "line", highlight: "highlight-box", freehand: "freehand", note: "annotation", image: "image",
        };
        return {
          type: mapping[operation.type] || "rect",
          ...common,
          points: operation.points
            ? Array.from({ length: Math.floor(operation.points.length / 2) }, (_, index) => ({
                x: Math.round(operation.points![index * 2] || 0),
                y: Math.round(operation.points![index * 2 + 1] || 0),
              }))
            : undefined,
          image: operation.imageIndex ?? 0,
        };
      });
  }

  async function applyChanges() {
    if (!file || isBusy) return;
    const hasRotation = Object.keys(rotations).some(
      (number) => rotations[Number(number)] !== baseRotations[Number(number)],
    );
    if (operations.length === 0 && !hasRotation) {
      setError("Add an annotation or rotate a page before applying changes.");
      return;
    }
    setError(null);
    setJob(null);
    setPhase("uploading");
    try {
      await Promise.all(operations.filter(op => op.type === "text" || op.type === "textbox").map(loadFont))
        .catch(() => { throw new Error(t("unavailable")); });
      const created = await createJob("edit-pdf", [file, ...images], {
        operations: toBackendOperations(),
        rotations,
      });
      setPhase("queued");
      const jobId = created.job_id;
      const timer = window.setInterval(async () => {
        try {
          const current = await getJob(jobId);
          if (current.status === "done") {
            setJob(current);
            setPhase("done");
            workspace.current?.scrollTo(0, 0);
            window.clearInterval(timer);
          } else if (current.status === "error") {
            setError(current.error?.includes("Unsupported characters") ? t("unsupported") :
              current.error?.includes("Font unavailable") ? t("unavailable") :
              current.error?.includes("Invalid text formatting") ? t("invalidFormat") : current.error || "Applying changes failed.");
            workspace.current?.scrollTo(0, 0);
            setPhase("error");
            window.clearInterval(timer);
          } else {
            setPhase("processing");
          }
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "Failed to check progress.");
          setPhase("error");
          window.clearInterval(timer);
        }
      }, 1000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Upload failed.");
      setPhase("error");
      workspace.current?.scrollTo(0, 0);
    }
  }

  const isBusy = phase === "uploading" || phase === "queued" || phase === "processing";

  const zoomIn = () => setZoom((value) => Math.min(4, Number((value + 0.1).toFixed(2))));
  const zoomOut = () => setZoom((value) => Math.max(0.25, Number((value - 0.1).toFixed(2))));

  function fit(full: boolean) {
    const area = workspace.current;
    if (area) setZoom(Math.max(.1, Math.min(2, (area.clientWidth - 36) / pageSize.width,
      full ? (area.clientHeight - 86) / pageSize.height : 2)));
  }

  return (
    <div className="full-editor flex h-[calc(100dvh-4rem)] min-h-[480px] flex-col bg-surface dark:bg-night-bg">
      <header className="flex flex-wrap items-center gap-3 border-b border-line bg-white px-4 py-2 dark:border-night-border dark:bg-night-panel">
        <Link href="/" className="flex items-center gap-2 font-bold text-ink dark:text-night-text">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">C</span>
          <span className="hidden sm:inline">Change<span className="text-primary dark:text-[#FF8A93]">Karo</span></span>
        </Link>
        <span className="hidden h-6 w-px bg-line dark:bg-night-border md:block" />
        <input
          value={filename}
          onChange={(event) => commit(operations, event.target.value)}
          aria-label={t("rename")}
          className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-medium text-ink hover:border-line focus:border-primary focus:outline-none dark:text-night-text dark:hover:border-night-border"
        />
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
          saveStatus === "saved" ? "bg-success/10 text-success" : saveStatus === "failed" ? "bg-danger/10 text-danger" : "bg-[var(--editor-active)] text-primary"
        }`}>
          {saveStatus === "saved" ? <CheckCircle2 size={12} className="mr-1 inline" /> : saveStatus === "saving" ? <Loader2 size={12} className="mr-1 inline animate-spin" /> : null}
          {t(saveStatus === "failed" ? "saveFailed" : saveStatus === "saving" ? "saving" : saveStatus === "editing" ? "editing" : "saved")}
        </span>
        <div className="flex items-center gap-1">
          <button onClick={undo} disabled={past.length === 0} title={t("undo")} aria-label={t("undo")} className="rounded-lg p-2 text-muted hover:bg-surface disabled:opacity-40 dark:hover:bg-night-elevated"><Undo2 size={18} /></button>
          <button onClick={redo} disabled={future.length === 0} title={t("redo")} aria-label={t("redo")} className="rounded-lg p-2 text-muted hover:bg-surface disabled:opacity-40 dark:hover:bg-night-elevated"><Redo2 size={18} /></button>
          <button onClick={() => { setSelectedId(null); requestAnimationFrame(() => requestAnimationFrame(() => window.print())); }} title={t("print")} aria-label={t("print")} className="rounded-lg p-2 text-muted hover:bg-surface dark:hover:bg-night-elevated"><Printer size={18} /></button>
          <button onClick={() => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); }} title={t("fullscreen")} aria-label={t("fullscreen")} className="rounded-lg p-2 text-muted hover:bg-surface dark:hover:bg-night-elevated"><Fullscreen size={18} /></button>
          <button className="rounded-lg p-2 lg:hidden" title={t("properties")} aria-label={t("properties")} onClick={() => setDrawer(true)}><SlidersHorizontal size={17}/></button>
          <button onClick={applyChanges} disabled={!file || isBusy} aria-label={t("download")} title={t("download")} className="btn-primary ml-1 px-3 py-2 text-xs sm:text-sm">
            {isBusy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            <span className="hidden sm:inline">{t("download")}</span>
          </button>
          <div className="relative">
            <button onClick={() => setShowMore((value) => !value)} title={t("more")} aria-label={t("more")} className="rounded-lg p-2 text-muted hover:bg-surface dark:hover:bg-night-elevated"><MoreHorizontal size={18} /></button>
            {showMore && (
              <div className="absolute right-0 top-10 z-50 w-56 rounded-xl border border-line bg-white p-2 shadow-card dark:border-night-border dark:bg-night-panel">
                <button onClick={() => { setShowShortcuts(true); setShowMore(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface dark:text-night-text dark:hover:bg-night-elevated"><Keyboard size={16} /> {t("shortcuts")}</button>
                <button onClick={() => { changeLanguage(language === "en" ? "hi" : "en"); setShowMore(false); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface dark:text-night-text dark:hover:bg-night-elevated"><Languages size={16} /> {language === "en" ? "हिन्दी" : "English"}</button>
                <div className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink dark:text-night-text"><ThemeToggle language={language} /> {t("theme")}</div>
                <Link href="/tools" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-surface dark:text-night-text dark:hover:bg-night-elevated"><SlidersHorizontal size={16} /> All tools</Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <nav className="flex shrink-0 overflow-x-auto whitespace-nowrap items-center gap-1 border-b border-line bg-white px-3 py-1.5 dark:border-night-border dark:bg-night-panel">
        {TOOL_TABS.map((entry) => (
          <button
            key={entry.key}
            onClick={() => { setTab(entry.key); if (entry.tools.length) setTool(entry.tools[0].key); }}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === entry.key ? "bg-[var(--editor-active)] text-primary dark:bg-primary/20 dark:text-[#FF8A93]" : "text-muted hover:text-primary dark:text-night-muted"
            }`}
          >
            {t(entry.label)}
          </button>
        ))}
      </nav>

      <div className="flex shrink-0 whitespace-nowrap items-center gap-1 overflow-x-auto border-b border-line bg-white px-3 py-1.5 dark:border-night-border dark:bg-night-panel">
        {TOOL_TABS.find((entry) => entry.key === tab)?.tools.length ? (
          TOOL_TABS.find((entry) => entry.key === tab)?.tools.map((item) => (
            <button
              key={item.key}
              onClick={() => { setTool(item.key); if (item.key !== "select") setSelectedId(null); }}
              aria-label={t(item.label)} title={t(item.label)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
                tool === item.key ? "bg-primary text-white" : "text-muted hover:bg-surface dark:text-night-muted dark:hover:bg-night-elevated"
              }`}
            >
              <item.icon size={16} /> <span className="hidden sm:inline">{t(item.label)}</span>
            </button>
          ))
        ) : (
          <span className="text-xs text-muted dark:text-night-muted">{t("planned")}</span>
        )}

        <span className="ml-auto flex items-center gap-2 text-xs text-muted dark:text-night-muted">
          <button onClick={zoomOut} title={t("zoomOut")} className="rounded p-1 hover:bg-surface dark:hover:bg-night-elevated"><ZoomOut size={15} /></button>
          {Math.round(zoom * 100)}%
          <button onClick={zoomIn} title={t("zoomIn")} className="rounded p-1 hover:bg-surface dark:hover:bg-night-elevated"><ZoomIn size={15} /></button>
          <button onClick={() => setZoom(1)} title={t("actualSize")} className="rounded px-2 py-1 hover:bg-surface dark:hover:bg-night-elevated">1:1</button>
          <button onClick={() => fit(false)} title={t("fitWidth")} className="rounded px-2 py-1 hover:bg-surface dark:hover:bg-night-elevated">{t("fitWidth")}</button>
          <button onClick={() => fit(true)} title={t("fitPage")} className="rounded px-2 py-1 hover:bg-surface dark:hover:bg-night-elevated">{t("fitPage")}</button>
        </span>
      </div>

      {showFormat && <TextFormattingToolbar style={formatting} change={changeFormat} language={language} />}
      {tab === "pages" && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-white px-3 py-2 dark:border-night-border dark:bg-night-panel">
          <span className="text-xs font-medium text-muted dark:text-night-muted">{t("applyTo")}</span>
          <select
            value={rotationTarget}
            onChange={(event) => setRotationTarget(event.target.value)}
            className="rounded-lg border border-line bg-white px-2 py-1.5 text-sm dark:border-night-border dark:bg-night-elevated dark:text-night-text"
          >
            <option value="current">{t("currentPage")}</option>
            <option value="selected">{t("selectedPages")}</option>
            <option value="all">{t("allPages")}</option>
            <option value="odd">{t("oddPages")}</option>
            <option value="even">{t("evenPages")}</option>
            <option value="range">{t("pageRange")}</option>
          </select>
          {rotationTarget === "range" && (
            <input
              value={rangeText}
              onChange={(event) => setRangeText(event.target.value)}
              placeholder="1-5, 2, 7-10"
              className="w-36 rounded-lg border border-line px-2 py-1.5 text-sm dark:border-night-border dark:bg-night-elevated dark:text-night-text"
            />
          )}
          <button onClick={() => rotateBy(-90)} disabled={!file || isBusy} title={t("rotateLeft")} aria-label={t("rotateLeft")} className="rounded-lg border border-line p-2 text-muted hover:border-primary hover:text-primary disabled:opacity-40 dark:border-night-border dark:text-night-muted"><RotateCcw size={16} /></button>
          <button onClick={() => rotateBy(90)} disabled={!file || isBusy} title={t("rotateRight")} aria-label={t("rotateRight")} className="rounded-lg border border-line p-2 text-muted hover:border-primary hover:text-primary disabled:opacity-40 dark:border-night-border dark:text-night-muted"><RotateCw size={16} /></button>
          <button onClick={() => rotateBy(180)} disabled={!file || isBusy} title={t("rotate180")} className="rounded-lg border border-line px-3 py-1.5 text-sm text-muted hover:border-primary hover:text-primary disabled:opacity-40 dark:border-night-border dark:text-night-muted">180°</button>
          <button
            onClick={() => {
              const next = { ...rotations };
              for (const number of safeTargetPages()) next[number] = baseRotations[number] ?? 0;
              commit(operations, filename, next);
            }}
            disabled={!file || isBusy}
            title={t("resetRotation")}
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-muted hover:border-primary hover:text-primary disabled:opacity-40 dark:border-night-border dark:text-night-muted"
          >
            {t("resetRotation")}
          </button>
          <span className="ml-auto truncate text-xs text-muted dark:text-night-muted" title={t("rotateHint")}>
            {t("selected")}: {safeTargetPages().slice(0, 12).join(", ") || "—"}{safeTargetPages().length > 12 ? "…" : ""}
          </span>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {sidebarOpen && (
          <aside className="hidden w-44 shrink-0 overflow-y-auto border-r border-line bg-white p-2 dark:border-night-border dark:bg-night-panel md:block">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-ink dark:text-night-text">{t("thumbnails")}</span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    setRotationTarget("selected");
                    setSelectedPages(selectedPages.length === pageCount ? [] : Array.from({ length: pageCount }, (_, index) => index + 1));
                  }}
                  title={t("allPages")}
                  className="rounded p-1 text-muted hover:bg-surface dark:hover:bg-night-elevated"
                >
                  <CheckCircle2 size={15} />
                </button>
                <button onClick={() => setSidebarOpen(false)} aria-label="Close thumbnails" className="rounded p-1 text-muted hover:bg-surface dark:hover:bg-night-elevated"><PanelLeftClose size={15} /></button>
              </div>
            </div>
            <input
              id="editor-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("search")}
              className="mb-2 w-full rounded-lg border border-line px-2 py-1.5 text-xs dark:border-night-border dark:bg-night-elevated"
            />
            <div className="space-y-2">
              {thumbnails.map((source, index) => {
                const number = index + 1;
                if (query.trim() && !String(number).includes(query.trim())) return null;
                const selectedPage = selectedPages.includes(number);
                const rotation = rotations[number] ?? baseRotations[number] ?? 0;
                const rotated = rotation !== (baseRotations[number] ?? 0);
                return (
                  <div
                    key={index}
                    className={`relative rounded-lg border p-1 ${page === number ? "border-primary bg-[var(--editor-active)]" : selectedPage ? "border-success" : "border-line hover:border-primary dark:border-night-border"}`}
                  >
                    <button onClick={() => setPage(number)} className="block w-full text-left" title={`${t("page")} ${number}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={source} alt={`Page ${number}`} className="mx-auto w-full" />
                      <span className="mt-1 block text-center text-[11px] text-muted">{number}</span>
                    </button>
                    <button
                      onClick={() => togglePageSelection(number)}
                      title={selectedPage ? t("selected") : t("select")}
                      aria-label={`Select page ${number}`}
                      className="absolute right-1 top-1 rounded bg-white/90 p-0.5 text-muted hover:text-primary dark:bg-night-panel/90"
                    >
                      {selectedPage ? <CheckCircle2 size={14} className="text-success" /> : <Circle size={14} />}
                    </button>
                    {rotated && (
                      <span className="absolute left-1 top-1 rounded bg-primary px-1 text-[10px] font-semibold text-white">{rotation}°</span>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>
        )}

        <main ref={workspace} className="relative min-w-0 flex-1 overflow-auto bg-[var(--editor-workspace)] p-2 sm:p-4">
          {!sidebarOpen && (
            <button onClick={() => setSidebarOpen(true)} className="absolute left-2 top-2 z-10 rounded-lg border border-line bg-white p-2 text-muted dark:border-night-border dark:bg-night-panel"><PanelLeftOpen size={16} /></button>
          )}
          {error && <p role="alert" className="mb-2 sticky left-0 text-sm text-danger">{error}</p>}
          {phase === "done" && job && (
            <div className="mx-auto mb-2 flex flex-wrap items-center justify-between gap-2 max-w-xl rounded-xl border border-success/30 bg-white p-4 dark:bg-night-panel">
              <p className="flex items-center gap-2 text-sm font-semibold text-success"><CheckCircle2 size={18} /> {t("ready")}</p>
              <a href={job.download_url ? downloadUrl(job.download_url) : "#"} download className="btn-primary"><Download size={16} /> {t("download")}</a>
            </div>
          )}
          {!file ? (
            <div className="mx-auto max-w-xl rounded-2xl border border-line bg-white p-6 shadow-card dark:border-night-border dark:bg-night-panel">
              <h2 className="text-lg font-semibold text-ink dark:text-night-text">{t("uploadPdf")}</h2>
              <div className="mt-4">
                <UploadDropzone
                  accept={["application/pdf", ".pdf"]}
                  multiple={false}
                  files={[]}
                  onFiles={(files) => setFile(files[0] ?? null)}
                  onRemove={() => undefined}
                />
              </div>
            </div>
          ) : (
            <div className="mx-auto w-max">
              <div className="mb-2 flex items-center justify-between gap-4">
                <button onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1} className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm disabled:opacity-40 dark:border-night-border dark:bg-night-panel dark:text-night-text"><ChevronLeft size={15} className="inline" /> {t("page")} {page}</button>
                <span className="text-sm text-muted">{t("of")} {pageCount}</span>
                <button onClick={() => setPage((value) => Math.min(pageCount, value + 1))} disabled={page >= pageCount} className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm disabled:opacity-40 dark:border-night-border dark:bg-night-panel dark:text-night-text">{t("page")} {page + 1} <ChevronRight size={15} className="inline" /></button>
              </div>
              <div className="pdf-paper overflow-hidden rounded bg-white shadow-card ring-1 ring-black/5">
                <EditorCanvas
                  language={language} defaultsForText={textDefaults}
                  pageImage={pageImage}
                  pageWidth={pageSize.width}
                  pageHeight={pageSize.height}
                  zoom={zoom}
                  operations={operations.filter((operation) => operation.page === page)}
                  selectedId={selectedId}
                  tool={tool}
                  images={imageElements}
                  onSelect={setSelectedId}
                  onChange={updateOperation}
                  onAdd={addOperation}
                  onDelete={(id) => { commit(operations.filter((item) => item.id !== id)); setSelectedId(null); }}
                />
              </div>
              <div className="mt-3">
                <UploadDropzone
                  accept={["image/jpeg", "image/png", ".jpg", ".jpeg", ".png"]}
                  multiple
                  files={images}
                  onFiles={(files) => setImages((current) => [...current, ...files])}
                  onRemove={(index) => setImages((current) => current.filter((_, i) => i !== index))}
                  hint="Images for the Insert tool"
                />
              </div>
            </div>
          )}
        </main>

        {drawer && <button className="fixed inset-0 z-[55] bg-black/40 lg:hidden" aria-label={t("close")} onClick={() => setDrawer(false)}/>}
        <aside className={`${drawer ? "fixed inset-x-0 bottom-0 z-[60] max-h-[70dvh] rounded-t-2xl shadow-xl lg:static lg:max-h-none" : "hidden"} shrink-0 overflow-y-auto border-l border-line bg-white p-4 dark:border-night-border dark:bg-night-panel lg:block lg:w-60`}>
          <button className="float-right p-2 lg:hidden" aria-label={t("close")} onClick={() => setDrawer(false)}><X size={18}/></button>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink dark:text-night-text"><SlidersHorizontal size={15} /> {t("properties")}</h2>
          {!selected ? (
            <p className="mt-4 text-xs leading-5 text-muted dark:text-night-muted">{t("noSelection")}</p>
          ) : (
            <div className="mt-4 space-y-4">
              {isText ? (
                <>
                  <label className="block text-xs text-muted">{t("text")}
                    <textarea data-edit-text maxLength={10000} rows={3} value={selected.text ?? ""}
                      onChange={event => updateOperation({ ...selected, text: event.target.value })}
                      className="mt-1 w-full rounded-lg border border-line p-2 text-base text-ink dark:border-night-border dark:bg-night-elevated dark:text-night-text" />
                  </label>
                  <TextFormattingToolbar panel style={selected} change={changeFormat} language={language} />
                  <button onClick={() => duplicate(selected)} className="flex items-center gap-2 text-sm"><Copy size={16}/>{t("duplicate")}</button>
                </>
              ) : <>
              <label className="block text-xs text-muted">{t("color")}
                <input type="color" value={selected.color ?? "#E63946"} onChange={(event) => updateOperation({ ...selected, color: event.target.value })} className="mt-1 h-9 w-full rounded border border-line dark:border-night-border" />
              </label>
              <label className="block text-xs text-muted">{t("opacity")}: {selected.opacity ?? 1}
                <input type="range" min={0.1} max={1} step={0.05} value={selected.opacity ?? 1} onChange={(event) => updateOperation({ ...selected, opacity: Number(event.target.value) })} className="mt-1 w-full" />
              </label>
              <label className="block text-xs text-muted">{t("stroke")}
                <input type="number" value={selected.stroke ?? 3} onChange={(event) => updateOperation({ ...selected, stroke: Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 dark:border-night-border dark:bg-night-elevated dark:text-night-text" />
              </label>
              </>}
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-xs text-muted">X
                  <input type="number" value={Math.round(selected.x)} onChange={(event) => updateOperation({ ...selected, x: Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 dark:border-night-border dark:bg-night-elevated dark:text-night-text" />
                </label>
                <label className="block text-xs text-muted">Y
                  <input type="number" value={Math.round(selected.y)} onChange={(event) => updateOperation({ ...selected, y: Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 dark:border-night-border dark:bg-night-elevated dark:text-night-text" />
                </label>
              </div>
              <label className="block text-xs text-muted">{t("rotation")}
                <input type="number" value={Math.round(selected.rotation ?? 0)} onChange={(event) => updateOperation({ ...selected, rotation: Number(event.target.value) })} className="mt-1 w-full rounded-lg border border-line px-2 py-1.5 dark:border-night-border dark:bg-night-elevated dark:text-night-text" />
              </label>
              <button onClick={() => { commit(operations.filter((item) => item.id !== selected.id)); setSelectedId(null); }} className="flex w-full items-center justify-center gap-2 rounded-lg border border-danger/30 px-3 py-2 text-sm text-danger hover:bg-danger/5"><Trash2 size={15} /> {t("delete")}</button>
            </div>
          )}
        </aside>
      </div>

      <footer className="flex shrink-0 overflow-x-auto whitespace-nowrap items-center gap-4 border-t border-line bg-white px-4 py-1.5 text-xs text-muted dark:border-night-border dark:bg-night-panel dark:text-night-muted">
        <span>{t("page")} {page} {t("of")} {pageCount}</span>
        <span>{Math.round(zoom * 100)}%</span>
        <span>{Math.round(pageSize.width)} × {Math.round(pageSize.height)} pt</span>
        <span>{t(saveStatus === "saved" ? "saved" : saveStatus === "failed" ? "saveFailed" : "saving")}</span>
        <span className="ml-auto">{selectedPages.length ? `${selectedPages.length} ${t("selected")} · ` : ""}{operations.filter((op) => op.page === page).length} {t("annotations")}</span>
      </footer>

      {showShortcuts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setShowShortcuts(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-card dark:bg-night-panel" onClick={(event) => event.stopPropagation()}>
            <h2 className="text-lg font-bold text-ink dark:text-night-text">{t("shortcuts")}</h2>
            <p className="mt-3 text-sm leading-7 text-muted dark:text-night-muted">{t("shortcutHelp")}</p>
            <button onClick={() => setShowShortcuts(false)} className="btn-primary mt-5">OK</button>
          </div>
        </div>
      )}

    </div>
  );
}
