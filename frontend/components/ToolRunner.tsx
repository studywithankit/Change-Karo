"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import UploadDropzone from "@/components/UploadDropzone";
import ToolCard from "@/components/ToolCard";
import { createJob, downloadUrl, formatBytes, getJob, type Job } from "@/lib/api";
import { getTool, toolsInCategory, type OptionField, type Tool } from "@/lib/tools";

const SignatureFont = dynamic(() => import("./editor/SignatureFont"));
const MAX_SIZE = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB || 512) * 1024 * 1024;

type Phase = "idle" | "uploading" | "queued" | "processing" | "done" | "error";

function message(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function initialOptions(tool: Tool): Record<string, string | number | boolean> {
  return Object.fromEntries(tool.options.map((option) => [option.key, option.default]));
}

function fileLink(job: Job, index: number): string {
  return downloadUrl(job.download_url ?? "").replace(/file=\d+/, `file=${index}`);
}

export default function ToolRunner({ slug }: { slug: string }) {
  const tool = getTool(slug);
  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<Record<string, string | number | boolean>>(() => tool ? initialOptions(tool) : {});
  const [phase, setPhase] = useState<Phase>("idle");
  const [jobId, setJobId] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (tool) setOptions(initialOptions(tool));
  }, [tool]);

  const isBusy = phase === "uploading" || phase === "queued" || phase === "processing";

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
          setError(current.error || "Processing failed.");
          setPhase("error");
          window.clearInterval(timer);
        } else {
          setPhase(current.status);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(message(cause));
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

  if (!tool) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-ink dark:text-night-text">Tool not found</h1>
        <Link href="/tools" className="btn-primary mt-6">Browse tools</Link>
      </section>
    );
  }

  const related = toolsInCategory(tool.category)
    .filter((item) => item.slug !== tool.slug)
    .slice(0, 4);

  function move(index: number, direction: -1 | 1) {
    setFiles((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function setOption(field: OptionField, value: string | number | boolean) {
    setOptions((current) => ({ ...current, [field.key]: value }));
  }

  async function handleProcess() {
    if (isBusy) return;
    if (files.length === 0) {
      setError("Add at least one file first.");
      return;
    }
    setError(null);
    setJob(null);
    setPhase("uploading");
    try {
      const created = await createJob(tool!.slug, files, slug === "sign-pdf" && options.mode !== "image"
        ? { ...options, fontId: options.fontId || "allura" } : options);
      setJobId(created.job_id);
      setPhase("queued");
    } catch (cause) {
      setError(message(cause));
      setPhase("error");
    }
  }

  function startOver() {
    setFiles([]);
    setJobId(null);
    setJob(null);
    setError(null);
    setPhase("idle");
  }

  const reduction =
    job && job.original_bytes > 0 && job.size && job.size < job.original_bytes
      ? Math.round((1 - job.size / job.original_bytes) * 100)
      : null;

  return (
    <>
      <section className="border-b border-line dark:border-night-border bg-surface dark:bg-night-panel px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">{tool.category.replace("-", " ")}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink dark:text-[#FF8A93] sm:text-4xl">{tool.name}</h1>
          <p className="mt-2 max-w-2xl text-muted dark:text-night-muted">{tool.description}</p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-line dark:border-night-border bg-white dark:bg-night-panel p-5 shadow-card sm:p-8">
          <h2 className="text-lg font-semibold text-ink dark:text-night-text">1. Add your files</h2>
          <p className="mb-3 text-sm">Online tool · Files go to the processing server. {slug==="translate-pdf"&&"Extracted text may reach an external translation provider. "}<a className="underline" href="/privacy">Privacy</a>{slug==="compress-pdf"&&<a className="ml-3 underline" href="/student-tools/pdf-size-controller">Set a KB limit locally</a>}{slug==="jpg-to-pdf"&&<a className="ml-3 underline" href="/student-tools/document-scanner">Combine photos locally</a>}</p>
          <UploadDropzone
            accept={tool.accept}
            multiple={tool.multiple}
            files={phase === "done" ? [] : files}
            onFiles={(incoming) => {
              setError(null);
              setPhase("idle");
              setFiles((current) => [...current, ...incoming]);
            }}
            onRemove={(index) => {
              setError(null);
              setPhase("idle");
              setFiles((current) => current.filter((_, position) => position !== index));
            }}
            disabled={isBusy}
            maxSize={MAX_SIZE}
            extraActions={
              tool.multiple && !isBusy
                ? (index) => (
                    <div className="flex shrink-0 gap-1">
                      <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className="rounded-lg p-1.5 text-muted dark:text-night-muted hover:bg-surface dark:bg-night-panel hover:text-primary disabled:opacity-30" aria-label="Move up"><ArrowUp size={16} /></button>
                      <button type="button" onClick={() => move(index, 1)} disabled={index === files.length - 1} className="rounded-lg p-1.5 text-muted dark:text-night-muted hover:bg-surface dark:bg-night-panel hover:text-primary disabled:opacity-30" aria-label="Move down"><ArrowDown size={16} /></button>
                    </div>
                  )
                : undefined
            }
          />

          {files.length > 0 && phase !== "done" && (
            <p className="mt-3 text-xs text-muted dark:text-night-muted">Total size: {formatBytes(files.reduce((sum, file) => sum + file.size, 0))}</p>
          )}

          {tool.options.length > 0 && (
            <div className="mt-8 border-t border-line dark:border-night-border pt-6">
              <h2 className="text-lg font-semibold text-ink dark:text-night-text">2. Configure</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {slug === "sign-pdf" && options.mode !== "image" && (
                  <SignatureFont id={String(options.fontId || "allura")} text={String(options.text || "")}
                    onChange={fontId => setOptions(current => ({ ...current, fontId }))}/>
                )}
                {tool.options.map((option) => (
                  <label key={option.key} className="block">
                    <span className="text-sm font-medium text-ink dark:text-night-text">{option.label}</span>
                    {option.type === "select" ? (
                      <select
                        value={String(options[option.key] ?? option.default)}
                        onChange={(event) => setOption(option, event.target.value)}
                        disabled={isBusy}
                        className="mt-1.5 w-full rounded-xl border border-line dark:border-night-border bg-white dark:bg-night-panel px-3 py-2.5 text-sm text-ink dark:text-night-text focus:border-primary focus:outline-none"
                      >
                        {option.options?.map((choice) => (
                          <option key={choice.value} value={choice.value}>{choice.label}</option>
                        ))}
                      </select>
                    ) : option.type === "textarea" ? (
                      <textarea
                        value={String(options[option.key] ?? option.default)}
                        onChange={(event) => setOption(option, event.target.value)}
                        placeholder={option.placeholder}
                        rows={3}
                        disabled={isBusy}
                        className="mt-1.5 w-full rounded-xl border border-line dark:border-night-border bg-white dark:bg-night-panel px-3 py-2.5 text-sm text-ink dark:text-night-text focus:border-primary focus:outline-none"
                      />
                    ) : option.type === "checkbox" ? (
                      <input
                        type="checkbox"
                        checked={Boolean(options[option.key])}
                        onChange={(event) => setOption(option, event.target.checked)}
                        disabled={isBusy}
                        className="mt-3 h-5 w-5 accent-[#E63946]"
                      />
                    ) : (
                      <input
                        type={option.type === "password" ? "password" : option.type === "color" ? "color" : option.type === "number" ? "number" : "text"}
                        step={option.type === "number" ? "any" : undefined}
                        value={String(options[option.key] ?? option.default)}
                        onChange={(event) => setOption(option, option.type === "number" ? Number(event.target.value) : event.target.value)}
                        placeholder={option.placeholder}
                        disabled={isBusy}
                        className="mt-1.5 w-full rounded-xl border border-line dark:border-night-border bg-white dark:bg-night-panel px-3 py-2.5 text-sm text-ink dark:text-night-text focus:border-primary focus:outline-none"
                      />
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          {tool.note && <p className="mt-6 text-xs text-muted dark:text-night-muted">{tool.note}</p>}

          <div className="mt-8 border-t border-line dark:border-night-border pt-6">
            <h2 className="text-lg font-semibold text-ink dark:text-night-text">{tool.options.length > 0 ? "3. Process" : "2. Process"}</h2>
            <button type="button" onClick={handleProcess} disabled={isBusy || files.length === 0 || phase === "done"} className="btn-primary mt-4 w-full sm:w-auto">
              {isBusy ? <><Loader2 size={17} className="animate-spin" /> Working…</> : <>{phase==="error"?"Retry "+tool.name:tool.name}</>}
            </button>

            {isBusy && (
              <div className="mt-5" role="status" aria-live="polite">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface dark:bg-night-panel">
                  <div className="h-full w-full animate-pulse rounded-full bg-primary" />
                </div>
                <p className="mt-2 text-sm text-muted dark:text-night-muted">
                  {phase === "uploading" ? "Uploading your files…" : phase === "queued" ? "Queued for processing…" : "Processing your document…"}
                </p>
              </div>
            )}

            {phase === "error" && error && (
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
                <XCircle size={18} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {phase === "done" && job && (
              <div className="mt-5 rounded-xl border border-success/30 bg-success/5 px-5 py-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-success">
                  <CheckCircle2 size={19} /> Your file is ready
                </div>
                {tool.slug === "compress-pdf" && job.original_bytes > 0 ? (
                  <p className="mt-2 text-sm text-ink dark:text-night-text">
                    {formatBytes(job.original_bytes)} → {formatBytes(job.size ?? 0)}
                    {reduction !== null
                      ? ` · ${reduction}% smaller`
                      : " · No reduction was possible, so your original was kept."}
                  </p>
                ) : (
                  reduction !== null && (
                    <p className="mt-2 text-sm text-ink dark:text-night-text">
                      {formatBytes(job.original_bytes)} → {formatBytes(job.size ?? 0)} · {reduction}% smaller
                    </p>
                  )
                )}
                <div className="mt-4 flex flex-wrap gap-3">
                  {(job.files.length ? job.files : [{ name: job.output_name ?? "output", size: job.size ?? 0, content_type: "application/octet-stream" }]).map((item, index) => (
                    <a key={`${item.name}-${index}`} href={job.download_url ? fileLink(job, index) : "#"} download className="btn-primary">
                      <Download size={17} /> Download {item.name}
                      <span className="font-normal opacity-80">({formatBytes(item.size)})</span>
                    </a>
                  ))}
                </div>
                <button type="button" onClick={startOver} className="mt-4 text-sm font-semibold text-muted dark:text-night-muted hover:text-primary">Start over</button>
              </div>
            )}
          </div>

          <p className="mt-6 flex items-center gap-2 text-xs text-muted dark:text-night-muted">
            <ShieldCheck size={15} className="text-success" />
            Files are processed in an isolated workspace and deleted automatically.
          </p>
        </div>
      </section>

      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-ink dark:text-night-text">Related tools</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => <ToolCard key={item.slug} tool={item} />)}
          </div>
          <Link href="/tools" className="mt-6 inline-block font-semibold text-primary hover:underline">Browse all tools →</Link>
        </section>
      )}
    </>
  );
}
