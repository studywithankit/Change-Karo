# ChangeKaro — Approved build plan (Phase 1 baseline)

## Decisions

| Item | Decision |
|---|---|
| AI environment | OpenCode |
| Deployment | Local first, cloud later |
| OS | Windows, project at `D:\pdf-platform` |
| Libraries | Free and open-source only |
| UI language | English first, i18n-ready |
| Brand | ChangeKaro |
| Scale target | 500 MB+ uploads, many concurrent users |

Two approved trade-offs:
1. Use Docker Desktop with WSL2 on Windows instead of fragile native installs of LibreOffice, Tesseract, Ghostscript and qpdf.
2. Keep 512 MB locally/self-hosted, but publish a reduced limit (25–50 MB) on free cloud hosting.

## Architecture

```
Browser (Next.js) → streaming multipart → FastAPI validation → SQLite job row
                                             ↓ enqueue
                                   Redis + Celery (or local async worker)
                                             ↓
                        isolated storage/{uploads,processing,outputs,temp}/<uuid>/
                                             ↓
                        signed, short-lived download → cleanup sweep
```

Async processing is used from the start because a 500 MB job cannot run inside an HTTP request. The local worker and Celery worker share one runner so switching backends is an environment change.

## Technology

- Frontend: Next.js 16, React 19, TypeScript, Tailwind CSS, lucide-react, react-dropzone, pdfjs-dist (later).
- Backend: FastAPI, Pydantic, SQLite for job metadata, Celery + Redis for queued jobs at scale.
- Engines: pypdf/pikepdf (organize), Ghostscript/qpdf/Pillow (compress, repair, PDF/A), PyMuPDF (render, crop, redact, overlays), LibreOffice (Office→PDF), WeasyPrint/restricted Playwright (HTML/URL→PDF), OCRmyPDF + Tesseract with `eng` and `hin`, pdf2docx/pdfplumber/openpyxl/python-pptx (PDF→Office), fabric.js (editor).
- Licences: mostly permissive; PyMuPDF and Ghostscript are AGPL-3.0, which is compatible with a source-released free product but requires care if the project is ever relicensed.

## Roadmap

1. Foundation — structure, design system, landing page, navigation, tool directory, upload component, async pipeline, storage/cleanup, security baseline, Merge PDF.
2. Essential operations — split, compress, JPG↔PDF, rotate, remove/extract/organize pages, protect.
3. Conversion — Word/Excel/PPT→PDF, PDF→Word/Excel/PPT, PDF/A, HTML→PDF.
4. Advanced editing — editor, page numbers, watermark, crop, forms, sign, redact, compare, repair.
5. OCR and AI — OCR (English then Hindi), summarizer, translate, PDF→Markdown.
6. QA — small/large/protected/corrupt/scanned files, multi-file uploads, mobile, concurrent jobs.

## Acceptance rule

A tool is complete only when it has a working UI, accepts valid files, rejects invalid files, performs a real backend operation, returns a correct output the user can download, cleans up its files and handles errors — with tests and a mobile check. Unfinished tools are never presented as working.

## Known limitations

- Native Windows dependency friction; Docker/WSL2 recommended.
- Free hosting cannot sustain 500 MB files or high concurrency.
- Office conversion fidelity is approximate.
- PDF→Word/PowerPoint need selectable text; scanned PDFs require OCR first.
- The editor will not directly rewrite existing text objects; it inserts and flattens annotations.
- Visual signatures are not certificate-backed digital signatures.
- No promised compression percentage; files expire and are never permanent.
- AI summarizer and PDF→Markdown run locally; translation needs a server-side engine and internet access. Optional system dependencies must be installed for Office, OCR, PDF/A and rendering tools.
