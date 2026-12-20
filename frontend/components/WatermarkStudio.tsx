"use client";

import { useEffect, useMemo, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Download, FileUp, Image as ImageIcon, Loader2, RotateCcw, Trash2, Type } from "lucide-react";

import { createJob, downloadUrl, getJob } from "@/lib/api";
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
  const [fontFamily, setFontFamily] = useState<"helv" | "tiro" | "cour">("helv");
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
    setFontFamily("helv");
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
        font_family: fontFamily,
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

  const previewFontFamily =
    fontFamily === "tiro" ? "Georgia, serif" : fontFamily === "cour" ? "monospace" : "system-ui, sans-serif";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900">Watermark PDF</h1>
        <p className="mt-1 text-sm text-slate-600">
          Add text or image watermarks with live preview, custom positioning, rotation, and page selection.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT PANEL */}
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
          {/* PDF Upload */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              1. Source PDF
            </label>
            <div
              {...pdfDropzone.getRootProps()}
              className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm hover:border-rose-400"
            >
              <input {...pdfDropzone.getInputProps()} />
              <span className="truncate font-medium text-slate-700">
                {pdfFile ? pdfFile.name : "Drop PDF here or click to browse"}
              </span>
              <FileUp className="h-4 w-4 shrink-0 text-slate-500" />
            </div>
          </div>

          {/* Mode */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              2. Watermark Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode("text")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${
                  mode === "text" ? "border-rose-600 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-700"
                }`}
              >
                <Type className="h-4 w-4" /> Text
              </button>
              <button
                type="button"
                onClick={() => setMode("image")}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${
                  mode === "image" ? "border-rose-600 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-700"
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
                placeholder="Watermark text"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={fontFamily}
                  onChange={(e) => setFontFamily(e.target.value as "helv" | "tiro" | "cour")}
                  className="rounded-xl border border-slate-300 px-2 py-1.5 text-sm"
                >
                  <option value="helv">Helvetica</option>
                  <option value="tiro">Times</option>
                  <option value="cour">Courier</option>
                </select>
                <input
                  type="number"
                  min={8}
                  max={200}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value) || 48)}
                  className="rounded-xl border border-slate-300 px-2 py-1.5 text-sm"
                />
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-9 w-full cursor-pointer rounded-xl border border-slate-300 p-1"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setBold(!bold)}
                  className={`rounded-lg border px-3 py-1 text-xs font-bold ${
                    bold ? "border-rose-600 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-600"
                  }`}
                >
                  Bold
                </button>
                <button
                  type="button"
                  onClick={() => setItalic(!italic)}
                  className={`rounded-lg border px-3 py-1 text-xs italic ${
                    italic ? "border-rose-600 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-600"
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
                className="flex cursor-pointer items-center justify-between rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm hover:border-rose-400"
              >
                <input {...imgDropzone.getInputProps()} />
                <span className="truncate font-medium text-slate-700">
                  {imageFile ? imageFile.name : "Drop PNG/JPG/WEBP or click"}
                </span>
                {imageFile && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setImageFile(null);
                    }}
                    className="ml-2 text-rose-600 hover:text-rose-800"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Image Size</span>
                  <span>{Math.round(scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={Math.round(scale * 100)}
                  onChange={(e) => setScale(Number(e.target.value) / 100)}
                  className="w-full accent-rose-600"
                />
              </div>
            </div>
          )}

          {/* Opacity & Rotation */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Opacity</span>
                <span>{Math.round(opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(opacity * 100)}
                onChange={(e) => setOpacity(Number(e.target.value) / 100)}
                className="w-full accent-rose-600"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Rotation</span>
                <span>{rotation}°</span>
              </div>
              <input
                type="range"
                min={-360}
                max={360}
                value={rotation}
                onChange={(e) => setRotation(Number(e.target.value))}
                className="w-full accent-rose-600"
              />
            </div>
          </div>

          {/* Position */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Position</span>
              <button
                type="button"
                onClick={() => setPosition("custom")}
                className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                  position === "custom" ? "bg-rose-600 text-white" : "bg-slate-100 text-slate-700"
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
                        ? "border-rose-600 bg-rose-50 text-rose-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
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
                  <span className="text-xs text-slate-500">X: {customX}%</span>
                  <input type="range" min={0} max={100} value={customX} onChange={(e) => setCustomX(Number(e.target.value))} className="w-full accent-rose-600" />
                </div>
                <div>
                  <span className="text-xs text-slate-500">Y: {customY}%</span>
                  <input type="range" min={0} max={100} value={customY} onChange={(e) => setCustomY(Number(e.target.value))} className="w-full accent-rose-600" />
                </div>
              </div>
            )}
          </div>

          {/* Repeat / Tiled */}
          <div className="rounded-xl border border-slate-200 p-3">
            <label className="flex cursor-pointer items-center justify-between text-sm font-medium text-slate-700">
              <span>Repeat across page (Tiled)</span>
              <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="h-4 w-4 accent-rose-600" />
            </label>
            {repeat && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <span className="text-xs text-slate-500">Spacing X: {spacingX}pt</span>
                  <input type="range" min={40} max={300} value={spacingX} onChange={(e) => setSpacingX(Number(e.target.value))} className="w-full accent-rose-600" />
                </div>
                <div>
                  <span className="text-xs text-slate-500">Spacing Y: {spacingY}pt</span>
                  <input type="range" min={40} max={300} value={spacingY} onChange={(e) => setSpacingY(Number(e.target.value))} className="w-full accent-rose-600" />
                </div>
              </div>
            )}
          </div>

          {/* Pages */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Pages</label>
            <div className="flex flex-wrap gap-1.5">
              {(["all", "first", "last", "odd", "even", "custom"] as PageMode[]).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setPageMode(pm)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium capitalize ${
                    pageMode === pm ? "border-rose-600 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-600"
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
                className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
              />
            )}
          </div>

          {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

          {/* Actions */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={handleApply}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {busy ? "Processing..." : "Apply Watermark"}
            </button>
            <button
              type="button"
              onClick={resetAll}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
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
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-slate-100 p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Live Preview</span>
            <button
              type="button"
              onClick={() => setPreviewLandscape(!previewLandscape)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
            >
              {previewLandscape ? "Landscape" : "Portrait"}
            </button>
          </div>

          <div className="flex flex-1 items-center justify-center">
            <div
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

              {repeat ? (
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-4 place-items-center overflow-hidden">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div
                      key={i}
                      style={{ opacity, transform: `rotate(${rotation}deg)`, color, fontFamily: previewFontFamily, fontWeight: bold ? 700 : 400, fontStyle: italic ? "italic" : "normal", fontSize: `${Math.max(10, fontSize * 0.45)}px` }}
                      className="whitespace-nowrap"
                    >
                      {mode === "text" ? text || "WATERMARK" : imagePreviewUrl ? <img src={imagePreviewUrl} alt="" className="max-h-14 object-contain" /> : "IMAGE"}
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  style={{ ...previewPositionStyle, opacity }}
                  className="pointer-events-none absolute whitespace-nowrap"
                >
                  {mode === "text" ? (
                    <span
                      style={{
                        color,
                        fontFamily: previewFontFamily,
                        fontWeight: bold ? 700 : 400,
                        fontStyle: italic ? "italic" : "normal",
                        fontSize: `${Math.max(10, fontSize * 0.55)}px`,
                      }}
                    >
                      {text || "WATERMARK"}
                    </span>
                  ) : imagePreviewUrl ? (
                    <img src={imagePreviewUrl} alt="Watermark preview" style={{ width: `${Math.max(24, scale * 220)}px` }} className="object-contain" />
                  ) : (
                    <span className="rounded border border-dashed border-slate-400 px-2 py-1 text-xs text-slate-400">
                      Image Watermark
                    </span>
                  )}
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
