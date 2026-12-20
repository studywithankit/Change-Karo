"use client";

import { useEffect, useMemo, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Download, FileUp, Image as ImageIcon, Loader2, RotateCcw, Trash2, Type } from "lucide-react";

import { createJob, downloadUrl, getJob } from "@/lib/api";
import FontPicker from "./editor/FontPicker";
import { canStyle, changeFamily, fontSpec } from "@/lib/fonts";
import { useEditorFont } from "./editor/useEditorFonts";
import { translate } from "@/lib/i18n";
import { OpenInEditorCard } from "@/components/OpenInEditorCard";

type Mode = "text" | "image";
type Position =
  | "top-left" | "top-center" | "top-right"
  | "middle-left" | "center" | "middle-right"
  | "bottom-left" | "bottom-center" | "bottom-right"
  | "custom";
type PageMode = "all" | "first" | "last" | "odd" | "even" | "custom";

const POSITIONS: { id: Position; label: string }[] = [
  { id: "top-left", label: "TL" },
  { id: "top-center", label: "TC" },
  { id: "top-right", label: "TR" },
  { id: "middle-left", label: "ML" },
  { id: "center", label: "C" },
  { id: "middle-right", label: "MR" },
  { id: "bottom-left", label: "BL" },
  { id: "bottom-center", label: "BC" },
  { id: "bottom-right", label: "BR" },
];

export function WatermarkStudio() {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);

  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("CONFIDENTIAL");
  const [fontFamily, setFontFamily] = useState("liberationsans");
  const [fontSize, setFontSize] = useState(48);
  const [color, setColor] = useState("#E63946");
  const [bold, setBold] = useState(true);
  const [italic, setItalic] = useState(false);

  const [scale, setScale] = useState(0.35);
  const [opacity, setOpacity] = useState(0.25);
  const [rotation, setRotation] = useState(-45);
  const [position, setPosition] = useState<Position>("center");
  const [customX, setCustomX] = useState(50);
  const [customY, setCustomY] = useState(50);

  const [repeat, setRepeat] = useState(false);
  const [spacingX, setSpacingX] = useState(120);
  const [spacingY, setSpacingY] = useState(120);

  const [pageMode, setPageMode] = useState<PageMode>("all");
  const [customPages, setCustomPages] = useState("");
  const [previewLandscape, setPreviewLandscape] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultName, setResultName] = useState<string>("watermarked.pdf");

  useEffect(() => {
    if (!imageFile) {
      setImagePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const pdfDropzone = useDropzone({
    accept: { "application/pdf": [".pdf"] },
    multiple: false,
    onDrop: (files) => {
      if (files[0]) {
        setPdfFile(files[0]);
        setResultUrl(null);
        setError(null);
      }
    },
  });

  const imgDropzone = useDropzone({
    accept: { "image/png": [".png"], "image/jpeg": [".jpg", ".jpeg"], "image/webp": [".webp"] },
    multiple: false,
    onDrop: (files) => {
      if (files[0]) {
        setImageFile(files[0]);
        setResultUrl(null);
        setError(null);
      }
    },
  });

  const resetAll = () => {
    setMode("text");
    setText("CONFIDENTIAL");
    setFontFamily("liberationsans");
    setFontSize(48);
    setColor("#E63946");
    setBold(true);
    setItalic(false);
    setScale(0.35);
    setOpacity(0.25);
    setRotation(-45);
    setPosition("center");
    setCustomX(50);
    setCustomY(50);
    setRepeat(false);
    setSpacingX(120);
    setSpacingY(120);
    setPageMode("all");
    setCustomPages("");
    setError(null);
    setResultUrl(null);
  };

  const handleApply = async () => {
    if (!pdfFile) {
      setError("Please upload a PDF file first.");
      return;
    }
    if (mode === "text" && !text.trim()) {
      setError("Watermark text cannot be empty.");
      return;
    }
    if (mode === "image" && !imageFile) {
      setError("Please upload a PNG, JPG, or WEBP watermark image.");
      return;
    }
    if (pageMode === "custom" && !customPages.trim()) {
      setError("Enter a custom page range (e.g. 1-3, 5).");
      return;
    }

    setBusy(true);
    setError(null);
    setResultUrl(null);
    try {
      const files = mode === "image" && imageFile ? [pdfFile, imageFile] : [pdfFile];
      const job = await createJob("watermark-pdf", files, {
        mode,
        text,
        fontId: fontFamily,
        font_size: fontSize,
        color,
        bold,
        italic,
        scale,
        opacity,
        rotation,
        position,
        custom_x: customX,
        custom_y: customY,
        repeat,
        spacing_x: spacingX,
        spacing_y: spacingY,
        page_mode: pageMode,
        pages: customPages,
      });
      let final = await getJob(job.job_id);
      while (final.status === "queued" || final.status === "processing") {
        await new Promise((r) => setTimeout(r, 700));
        final = await getJob(job.job_id);
      }
      if (final.status === "error") {
        throw new Error(final.error || "Watermarking failed.");
      }
      if (final.download_url) {
        setResultUrl(downloadUrl(final.download_url));
        const base = pdfFile.name.replace(/\.pdf$/i, "");
        setResultName(`${base}_watermarked.pdf`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to apply watermark.");
    } finally {
      setBusy(false);
    }
  };

  const previewPositionStyle = useMemo(() => {
    if (position === "custom") {
      return { left: `${customX}%`, top: `${customY}%`, transform: `translate(-50%, -50%) rotate(${rotation}deg)` };
    }
    const x = position.includes("left") ? "14%" : position.includes("right") ? "86%" : "50%";
    const y = position.includes("top") ? "12%" : position.includes("bottom") ? "88%" : "50%";
    return { left: x, top: y, transform: `translate(-50%, -50%) rotate(${rotation}deg)` };
  }, [position, customX, customY, rotation]);

  const style = { fontId: fontFamily, bold, italic };
  const status = useEditorFont(style, mode === "text");
  const { css, family } = fontSpec(style);
  const [dimensions, setDimensions] = useState([595, 842]);
  useEffect(() => {
    let active = true;
    if (pdfFile) void (async () => {
      const { PDFDocument } = await import("pdf-lib");
      const pdf = await PDFDocument.load(await pdfFile.arrayBuffer());
      const first = pdf.getPage(0);
      const { width, height } = first.getCropBox();
      if (active && width > 0 && height > 0) {
        setDimensions([Math.min(width, height), Math.max(width, height)]);
        setPreviewLandscape((width > height) !== (first.getRotation().angle % 180 !== 0));
      }
    })().catch(() => { if (active) setDimensions([595, 842]); });
    return () => { active = false; };
  }, [pdfFile]);
  const [pw, ph] = previewLandscape ? [...dimensions].reverse() : dimensions;
  const textWidth = useMemo(() => {
    if (status !== "ready") return 0;
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = `${css.fontStyle} ${css.fontWeight} ${fontSize}px ${css.fontFamily}`;
    return ctx.measureText(text).width;
  }, [css.fontStyle, css.fontWeight, css.fontFamily, status, text, fontSize]);
  const sx = textWidth + spacingX, sy = fontSize + spacingY;
  const cols = Math.ceil(pw / sx);
  const centers = repeat ? Array.from({ length: Math.min(10000, cols * Math.ceil(ph / sy)) }, (_, i) =>
    [(i % cols + .5)*sx, (Math.floor(i/cols) + .5)*sy]) : [[
    position === "custom" ? pw * customX / 100 : position.includes("left") ? 24 + textWidth/2 : position.includes("right") ? pw - 24 - textWidth/2 : pw/2,
    position === "custom" ? ph * customY / 100 : position.includes("top") ? 24 + fontSize/2 : position.includes("bottom") ? ph - 24 - fontSize/2 : ph/2,
  ]];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-[color:var(--editor-text)]">Watermark PDF</h1>
        <p className="mt-1 text-sm text-[color:var(--editor-muted)]">
          Add text or image watermarks with live preview, custom positioning, rotation, and page selection.
        </p>
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-12 [&>*]:min-w-0">
        {/* LEFT PANEL */}
        <div className="space-y-5 rounded-2xl border border-[color:var(--editor-border)] bg-[var(--editor-panel)] p-5 shadow-sm lg:col-span-5">
          {/* PDF Upload */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[color:var(--editor-muted)]">
              1. Source PDF
            </label>
            <div
              {...pdfDropzone.getRootProps()}
              className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-dashed border-[color:var(--editor-border)] bg-[var(--editor-surface)] px-4 py-3 text-sm hover:border-rose-400"
            >
              <input {...pdfDropzone.getInputProps()} />
              <span className="truncate font-medium text-[color:var(--editor-text)]">
                {pdfFile ? pdfFile.name : "Drop PDF here or click to browse"}
              </span>
              <FileUp className="h-4 w-4 shrink-0 text-[color:var(--editor-muted)]" />
            </div>
          </div>

          {/* Mode */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[color:var(--editor-muted)]">
              2. Watermark Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode("text")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${
                  mode === "text" ? "border-rose-600 bg-[var(--editor-active)] text-[color:var(--editor-accent-text)]" : "border-[color:var(--editor-border)] text-[color:var(--editor-text)]"
                }`}
              >
                <Type className="h-4 w-4" /> Text
              </button>
              <button
                type="button"
                onClick={() => setMode("image")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${
                  mode === "image" ? "border-rose-600 bg-[var(--editor-active)] text-[color:var(--editor-accent-text)]" : "border-[color:var(--editor-border)] text-[color:var(--editor-text)]"
                }`}
              >
                <ImageIcon className="h-4 w-4" /> Image
              </button>
            </div>
          </div>

          {mode === "text" ? (
            <div className="space-y-3">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={1000} aria-label="Watermark text" placeholder="Watermark text"
                className="w-full rounded-xl border border-[color:var(--editor-border)] px-3 py-2 text-sm"
              />
              <FontPicker value={fontFamily} onChange={font => {
                const next = changeFamily(font, style);
                setFontFamily(font.id); setBold(!!next.bold); setItalic(!!next.italic);
              }}/>
              {status !== "ready" && <p role="status">{translate("en", status)}</p>}
              <div className="grid grid-cols-2 gap-2">
                <input aria-label="Font size"
                  type="number"
                  min={8}
                  max={200}
                  value={fontSize}
                  onChange={e => setFontSize(Math.min(200, Number(e.target.value)))}
                  onBlur={() => setFontSize(Math.max(8, fontSize))}
                  className="rounded-xl border border-[color:var(--editor-border)] px-2 py-1.5 text-sm"
                />
                <input
                  type="color" aria-label="Text color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-9 w-full cursor-pointer rounded-xl border border-[color:var(--editor-border)] p-1"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!canStyle({ ...style, bold: !bold })} aria-pressed={bold} onClick={() => setBold(!bold)}
                  className={`rounded-lg border px-3 py-1 text-xs font-bold ${
                    bold ? "border-rose-600 bg-[var(--editor-active)] text-[color:var(--editor-accent-text)]" : "border-[color:var(--editor-border)] text-[color:var(--editor-muted)]"
                  }`}
                >
                  Bold
                </button>
                <button
                  type="button"
                  disabled={!canStyle({ ...style, italic: !italic })} aria-pressed={italic} onClick={() => setItalic(!italic)}
                  className={`rounded-lg border px-3 py-1 text-xs italic ${
                    italic ? "border-rose-600 bg-[var(--editor-active)] text-[color:var(--editor-accent-text)]" : "border-[color:var(--editor-border)] text-[color:var(--editor-muted)]"
                  }`}
                >
                  Italic
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                {...imgDropzone.getRootProps()}
                className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-dashed border-[color:var(--editor-border)] bg-[var(--editor-surface)] px-4 py-3 text-sm hover:border-rose-400"
              >
                <input {...imgDropzone.getInputProps()} />
                <span className="truncate font-medium text-[color:var(--editor-text)]">
                  {imageFile ? imageFile.name : "Drop PNG/JPG/WEBP or click"}
                </span>
                {imageFile && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setImageFile(null);
                    }}
                    className="ml-2 text-[color:var(--editor-accent-text)] hover:text-[color:var(--editor-accent-text)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div>
                <div className="flex justify-between text-xs text-[color:var(--editor-muted)]">
                  <span>Image Size</span>
                  <span>{Math.round(scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  aria-label="Image scale" value={Math.round(scale * 100)}
                  onChange={(e) => setScale(Number(e.target.value) / 100)}
                  className="w-full accent-rose-600"
                />
              </div>
            </div>
          )}

          {/* Opacity & Rotation */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-xs text-[color:var(--editor-muted)]">
                <span>Opacity</span>
                <span>{Math.round(opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                aria-label="Opacity" value={Math.round(opacity * 100)}
                onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                className="w-full accent-rose-600"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-[color:var(--editor-muted)]">
                <span>Rotation</span>
                <span>{rotation}°</span>
              </div>
              <input
                type="range"
                min={-360}
                max={360}
                aria-label="Rotation" value={rotation}
                onChange={(e) => setRotation(Number(e.target.value))}
                className="w-full accent-rose-600"
              />
            </div>
          </div>

          {/* Position */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[color:var(--editor-muted)]">Position</span>
              <button
                type="button"
                onClick={() => setPosition("custom")}
                className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                  position === "custom" ? "bg-primary text-white" : "bg-[var(--editor-surface)] text-[color:var(--editor-text)]"
                }`}
              >
                Custom X/Y
              </button>
            </div>
            {!repeat && (
              <div className="grid grid-cols-3 gap-1.5">
                {POSITIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPosition(p.id)}
                    className={`rounded-lg border py-1.5 text-xs font-medium ${
                      position === p.id
                        ? "border-rose-600 bg-[var(--editor-active)] text-[color:var(--editor-accent-text)]"
                        : "border-[color:var(--editor-border)] text-[color:var(--editor-muted)] hover:bg-[var(--editor-surface)]"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
            {position === "custom" && !repeat && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <span className="text-xs text-[color:var(--editor-muted)]">X: {customX}%</span>
                  <input type="range" min={0} max={100} aria-label="Custom X" value={customX} onChange={(e) => setCustomX(Number(e.target.value))} className="w-full accent-rose-600" />
                </div>
                <div>
                  <span className="text-xs text-[color:var(--editor-muted)]">Y: {customY}%</span>
                  <input type="range" min={0} max={100} aria-label="Custom Y" value={customY} onChange={(e) => setCustomY(Number(e.target.value))} className="w-full accent-rose-600" />
                </div>
              </div>
            )}
          </div>

          {/* Repeat / Tiled */}
          <div className="rounded-xl border border-[color:var(--editor-border)] p-3">
            <label className="flex cursor-pointer items-center justify-between text-sm font-medium text-[color:var(--editor-text)]">
              <span>Repeat across page (Tiled)</span>
              <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="h-4 w-4 accent-rose-600" />
            </label>
            {repeat && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <span className="text-xs text-[color:var(--editor-muted)]">Spacing X: {spacingX}pt</span>
                  <input type="range" min={40} max={300} aria-label="Spacing X" value={spacingX} onChange={(e) => setSpacingX(Number(e.target.value))} className="w-full accent-rose-600" />
                </div>
                <div>
                  <span className="text-xs text-[color:var(--editor-muted)]">Spacing Y: {spacingY}pt</span>
                  <input type="range" min={40} max={300} aria-label="Spacing Y" value={spacingY} onChange={(e) => setSpacingY(Number(e.target.value))} className="w-full accent-rose-600" />
                </div>
              </div>
            )}
          </div>

          {/* Pages */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[color:var(--editor-muted)]">Pages</label>
            <div className="flex flex-wrap gap-1.5">
              {(["all", "first", "last", "odd", "even", "custom"] as PageMode[]).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setPageMode(pm)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium capitalize ${
                    pageMode === pm ? "border-rose-600 bg-[var(--editor-active)] text-[color:var(--editor-accent-text)]" : "border-[color:var(--editor-border)] text-[color:var(--editor-muted)]"
                  }`}
                >
                  {pm}
                </button>
              ))}
            </div>
            {pageMode === "custom" && (
              <input
                type="text"
                value={customPages}
                onChange={(e) => setCustomPages(e.target.value)}
                placeholder="e.g. 1-3, 5, 8-10"
                className="mt-2 w-full rounded-xl border border-[color:var(--editor-border)] px-3 py-1.5 text-sm"
              />
            )}
          </div>

          {error && <p className="rounded-xl bg-[var(--editor-active)] px-3 py-2 text-xs font-medium text-[color:var(--editor-accent-text)]">{error}</p>}

          {/* Actions */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={busy || (mode === "text" && status !== "ready")}
              onClick={handleApply}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {busy ? "Processing..." : "Apply Watermark"}
            </button>
            <button
              type="button"
              onClick={resetAll}
              className="flex items-center gap-1.5 rounded-xl border border-[color:var(--editor-border)] px-3 py-2.5 text-sm font-medium text-[color:var(--editor-text)] hover:bg-[var(--editor-surface)]"
            >
              <RotateCcw className="h-4 w-4" /> Reset
            </button>
          </div>

          {resultUrl && (
            <a
              href={resultUrl}
              download={resultName}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Download className="h-4 w-4" /> Download {resultName}
            </a>
          )}
        </div>

        {/* RIGHT PANEL: LIVE PREVIEW */}
        <div className="flex flex-col rounded-2xl border border-[color:var(--editor-border)] bg-[var(--editor-surface)] p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[color:var(--editor-muted)]">Live Preview</span>
            <button
              type="button"
              onClick={() => setPreviewLandscape(!previewLandscape)}
              className="rounded-lg border border-[color:var(--editor-border)] bg-[var(--editor-panel)] px-2.5 py-1 text-xs font-medium text-[color:var(--editor-text)]"
            >
              {previewLandscape ? "Landscape" : "Portrait"}
            </button>
          </div>

          <div className="flex flex-1 items-center justify-center">
            <div
              style={{ aspectRatio: `${pw}/${ph}` }}
              className={`relative overflow-hidden rounded-lg border border-slate-300 bg-white shadow-md ${
                previewLandscape ? "aspect-[842/595] w-full max-w-xl" : "aspect-[595/842] w-full max-w-md"
              }`}
            >
              <div className="p-8 text-xs leading-relaxed text-slate-300 select-none">
                <div className="mb-3 h-4 w-2/3 rounded bg-slate-200" />
                <div className="mb-2 h-2.5 w-full rounded bg-slate-100" />
                <div className="mb-2 h-2.5 w-5/6 rounded bg-slate-100" />
                <div className="mb-2 h-2.5 w-4/5 rounded bg-slate-100" />
              </div>

              {mode === "text" ? (
                <svg viewBox={`0 0 ${pw} ${ph}`} className="pointer-events-none absolute inset-0 h-full w-full">
                  {status === "ready" && centers.map(([x,y], i) => (
                    <text key={i} x={x} y={y + family.baseline * fontSize} textAnchor="middle"
                      transform={`rotate(${rotation} ${x} ${y})`} fill={color} opacity={opacity}
                      style={{ ...css, fontSize, fontOpticalSizing: "none", whiteSpace: "pre" }}>{text}</text>
                  ))}
                </svg>
              ) : repeat ? (
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-4 place-items-center overflow-hidden">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} style={{ opacity, transform: `rotate(${rotation}deg)` }} className="text-slate-600">
                      {imagePreviewUrl ? <img src={imagePreviewUrl} alt="" className="max-h-14 object-contain" /> : "IMAGE"}
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ ...previewPositionStyle, opacity }} className="pointer-events-none absolute whitespace-nowrap">
                  {imagePreviewUrl ? (
                    <img src={imagePreviewUrl} alt="Watermark preview" style={{ width: `${Math.max(24, scale * 220)}px` }} className="object-contain" />
                  ) : <span className="rounded border border-dashed border-slate-400 px-2 py-1 text-xs text-slate-600">Image Watermark</span>}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <OpenInEditorCard file={pdfFile} />
    </div>
  );
}
