export type JobStatus = "queued" | "processing" | "done" | "error";

export type ResultFile = {
  name: string;
  content_type: string;
  size: number;
};

export type Job = {
  job_id: string;
  tool: string;
  status: JobStatus;
  created_at: number;
  error: string | null;
  output_name: string | null;
  size: number | null;
  download_url: string | null;
  files: ResultFile[];
  original_bytes: number;
};

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export async function createJob(
  tool: string,
  files: File[],
  options?: Record<string, unknown>,
): Promise<{ job_id: string; status_url: string }> {
  const form = new FormData();
  form.append("tool", tool);
  for (const file of files) form.append("files", file);
  if (options) form.append("options", JSON.stringify(options));

  const response = await fetch(`${API_URL}/api/jobs`, { method: "POST", body: form });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new Error(data.detail || "Upload failed. Please try again.");
  }
  return (await response.json()) as { job_id: string; status_url: string };
}

export async function getJob(jobId: string): Promise<Job> {
  const response = await fetch(`${API_URL}/api/jobs/${jobId}`, { cache: "no-store" });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new Error(data.detail || "Could not check job status.");
  }
  return (await response.json()) as Job;
}

export async function renderPage(
  file: File,
  page: number,
  rotation: number,
  scale: number,
): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  form.append("page", String(page));
  form.append("rotation", String(rotation));
  form.append("scale", String(scale));
  const response = await fetch(`${API_URL}/api/editor/render`, { method: "POST", body: form });
  if (!response.ok) throw new Error("The page could not be rendered.");
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function downloadUrl(path: string): string {
  return path.startsWith("http") ? path : `${API_URL}${path}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
