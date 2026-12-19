# ChangeKaro

**Every PDF Tool You Need. Completely Free.**

ChangeKaro is a free, no-account PDF processing website. It is a real full-stack application: an upload is validated, sent to a Python backend, processed by an actual PDF library, and returned as a downloadable file. There are no premium plans, subscriptions, payments, ads or locked tools.

> **Current status:** All 32 planned tools are implemented with real backend processors and live tool pages. Every tool is free, requires no account, and performs an actual operation. Optional system dependencies (LibreOffice, Tesseract, Ghostscript, OCRmyPDF, WeasyPrint, translation engine) must be installed for the corresponding tools to succeed; failures are reported clearly rather than faked.

---

## 1. Project structure

```
pdf-platform/
├── frontend/          Next.js 16 + React + TypeScript + Tailwind
│   ├── app/           Pages (landing, /tools, /merge-pdf, info pages)
│   ├── components/    Reusable UI (Navbar, Footer, UploadDropzone, ToolCard, ...)
│   ├── lib/           Tool catalogue, API client, file store
│   └── Dockerfile
├── backend/           FastAPI application
│   ├── app/
│   │   ├── api/       REST routes
│   │   ├── core/      Config, security, storage, cleanup
│   │   ├── db.py      SQLite job metadata
│   │   ├── processors/ One module per real PDF operation
│   │   ├── schemas/   Pydantic models
│   │   ├── workers/   Local async worker + optional Celery worker
│   │   └── main.py    App entry point
│   ├── tests/         Processor and security tests
│   ├── requirements.txt
│   └── Dockerfile
├── storage/           uploads/ processing/ outputs/ temp/ (+ jobs.sqlite3 at runtime)
├── documentation/     Plan and design notes
├── .env.example
├── docker-compose.yml
└── README.md
```

No user documents are ever placed in the database or served as static files.

---

## 2. Prerequisites

- **Node.js 20+** (Node 26 is fine)
- **Python 3.11+** with `venv` and `pip`
- **Docker Desktop** (optional, WSL2 backend on Windows) for the one-command stack
- A modern browser

On this Windows machine, note:
- Python was only the Microsoft Store placeholder at setup time — install a real Python from python.org or `winget install Python.Python.3.12`.
- PowerShell may block `npm.ps1`. Use one of:
  ```powershell
  Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
  ```
  then run `npm` normally in that shell, or use `npm.cmd` directly.

---

## 3. Local development (without Docker)

### 3.1 Configure environment

```powershell
cd D:\pdf-platform
Copy-Item .env.example .env
```

### 3.2 Backend

```powershell
cd D:\pdf-platform\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m pytest -q
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

API docs: http://127.0.0.1:8000/docs
Health check: http://127.0.0.1:8000/health
Tool/dependency diagnostics: http://127.0.0.1:8000/api/diagnostics

On Windows you can also run `scripts\start_backend.bat` from any directory. If a tool reports
"This tool is not available yet", the running backend is stale — stop the old uvicorn process
and restart it. `/api/diagnostics` must report `registered_tools: 32`.

The default `WORKER_BACKEND=local` runs jobs in-process, so Redis is **not** required for local development.

### 3.3 Frontend (in a second terminal)

```powershell
cd D:\pdf-platform\frontend
npm install
npm run dev
```

Open http://localhost:3000. The frontend talks to `NEXT_PUBLIC_API_URL` from `.env` (default `http://localhost:8000`).

### 3.4 Try it

1. Open http://localhost:3000.
2. Drop two PDFs into the hero area (or open `/merge-pdf` directly).
3. Reorder them, click **Merge PDF**, wait for the status to change, then download.

---

## 4. Docker stack (includes Redis + Celery worker)

```powershell
cd D:\pdf-platform
Copy-Item .env.example .env
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:8000
- The compose file overrides `WORKER_BACKEND=celery` and starts a dedicated worker service.

Stop with `docker compose down`. Uploaded files live in `./storage` on the host and are cleaned up automatically.

---

## 5. Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `APP_NAME` | `ChangeKaro` | API title |
| `MAX_UPLOAD_MB` | `512` | Hard per-job upload cap |
| `JOB_TTL_HOURS` | `1` | Working-file retention |
| `OUTPUT_TTL_HOURS` | `6` | Finished-download retention |
| `CLEANUP_INTERVAL_SECONDS` | `300` | Cleanup sweep interval |
| `WORKER_BACKEND` | `local` | `local` or `celery` |
| `MAX_WORKERS` | `2` | Concurrent processing threads |
| `JOB_TIMEOUT_SECONDS` | `600` | Per-job timeout |
| `RATE_LIMIT_PER_HOUR` | `60` | Per-IP job limit |
| `REDIS_URL` | `redis://localhost:6379/0` | Celery broker/result backend |
| `CORS_ORIGINS` | localhost:3000 | Allowed browser origins |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Backend URL for the frontend |
| `NEXT_PUBLIC_MAX_UPLOAD_MB` | `512` | Client-side size hint |

Secrets stay in `.env`, which is git-ignored.

---

## 6. API overview

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Health check |
| `GET` | `/api/tools` | Tool catalogue with implemented flags |
| `POST` | `/api/jobs` | Multipart upload: `tool`, `files`, optional `options` JSON → `202` with job id |
| `GET` | `/api/jobs/{id}` | Status, error, and (when done) download URL |
| `GET` | `/api/jobs/{id}/download?token=…` | Download result; token-bound and expiring |

Full interactive documentation is at `/docs` when the backend runs.

Upload flow: validate tool → rate limit → stream files to an isolated workspace → verify extension, size and magic bytes → create job row → enqueue → worker processes → client polls → download with a short-lived token → cleanup removes the workspace.

---

## 7. Storage, retention and security

- Workspaces: `storage/{uploads,processing,outputs,temp}/<random-uuid>/`.
- Job IDs are 32-character hex strings; user input can never influence a path.
- Stored filenames are random UUIDs; original names are sanitised for downloads only.
- Magic bytes must match the declared extension.
- Size and rate limits, per-job timeouts and bounded worker concurrency are enforced.
- Downloads require a job-bound token; temporary directories are never served publicly.
- A startup sweep plus a periodic sweep delete expired jobs and files.
- Errors returned to clients never include filesystem paths or stack traces.
- The storage tree is git-ignored and contains only a few small test/placeholder files.

---

## 8. Testing

```powershell
cd D:\pdf-platform\backend
python -m pytest -q
```

Current tests cover real merging (page counts and order), validation errors, magic-byte checks, size limits, job-id traversal protection and filename sanitisation.

Run `python scripts/verify_processors.py` (or `scripts\verify_tools.bat`) to exercise every processor. Tools whose optional dependencies are missing are reported as SKIP, never as passing. On the development machine used to build this project, 20 tools pass, 12 are skipped for missing LibreOffice/Tesseract/Ghostscript/PyMuPDF etc., and none fail.

---

## 9. Deployment notes

- Frontend: Cloudflare Pages / Vercel / Netlify (free tiers work well).
- Backend: local/self-hosted first. Free cloud tiers usually cap request bodies far below 512 MB — set `MAX_UPLOAD_MB` to a realistic value (e.g. `25`–`50`) for a free public instance and keep the full limit for self-hosted deployments.
- Use HTTPS in production (e.g. Caddy as a reverse proxy).
- Set `WORKER_BACKEND=celery` with Redis when running more than one backend instance.
- Keep `.env` outside source control and configure secrets in the host environment.

---

## 10. Roadmap

- **Phase 1 (done):** foundation, landing page, tool directory, upload component, async job pipeline, security baseline.
- **Phase 2 (done):** merge, split, compress, JPG↔PDF, rotate, remove/extract/organize pages, protect.
- **Phase 3 (done):** Office conversions, PDF→Word/Excel/PPT, PDF/A, HTML→PDF.
- **Phase 4 (in progress):** editor, page numbers, watermark, crop, forms, sign, redact, compare, repair. `/edit-pdf` has a full editor shell (header, six tool tabs, page thumbnails, Konva editing layer, contextual properties, status bar, autosave, English/Hindi UI, shortcuts). The Pages tab includes working page rotation (left/right/180/reset, current/selected/all/odd/even/custom range) with live previews, autosave and undo/redo. Organize/View tabs are being wired next; the previous simple editor remains in `components/PdfEditor.tsx` as a fallback.
- **Phase 5 (done):** OCR (English/Hindi), extractive summarizer, translate, PDF→Markdown.
- **Phase 6 (in progress):** QA across small/large/protected/corrupt/scanned files, mobile browsers and concurrent jobs.

See `documentation/PLAN.md` for the approved architecture and trade-offs.

---

## 11. Troubleshooting

| Problem | Fix |
|---|---|
| `python` opens Microsoft Store | Install a real Python and ensure it is first on PATH. |
| `npm.ps1 cannot be loaded` | Run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` in that shell, or use `npm.cmd`. |
| Upload rejected | Check file type, magic bytes and the configured size limit. |
| Job stays queued | Confirm the worker is running; with `WORKER_BACKEND=celery`, confirm Redis is up. |
| Download link expired | Re-run the tool; finished files have a short retention window. |
| Font looks wrong | The Inter web font needs internet access; the system sans-serif fallback is used offline. |
| Python is blocked by "Application Control policy" | Some managed machines block unsigned interpreters and extension DLLs. On such machines the backend cannot run locally; use a normal developer machine or a container/VM. The merge algorithm itself was verified against real pypdf. |
