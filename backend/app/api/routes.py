"""REST API: tool catalogue, job creation, status and secure download."""

from __future__ import annotations

import json
import secrets
import time
import uuid
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, Response

from app import db
from app.core.config import settings
from app.core.security import rate_limiter, safe_download_name, secure_filename, validate_upload, is_valid_job_id
from app.core.storage import create_workspace, delete_workspace, workspace_for
from app.processors import PROCESSORS, get_tool, list_tools
from app.schemas.job import JobAccepted, JobResponse, ResultFile

router = APIRouter(prefix=settings.api_prefix, tags=["jobs"])

MAX_FILES_PER_JOB = 20


def enqueue_job(job_id: str) -> None:
    if settings.worker_backend == "celery":
        from app.workers.celery_app import process_job

        process_job.delay(job_id)
    else:
        from app.workers.local import worker

        worker.enqueue(job_id)


async def _save_upload(upload: UploadFile, destination: Path, limit: int) -> int:
    """Stream to disk with a hard size cap instead of holding the file in memory."""
    total = 0
    with destination.open("wb") as handle:
        while True:
            chunk = await upload.read(1024 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > limit:
                raise ValueError("The file is too large.")
            handle.write(chunk)
    if total == 0:
        raise ValueError("The file is empty.")
    return total


@router.post("/editor/render")
async def render_page(
    request: Request,
    file: UploadFile = File(...),
    page: int = Form(1),
    rotation: int = Form(0),
    scale: float = Form(1.0),
) -> Response:
    """Render one page to PNG for the editor preview/thumbnails."""
    client_ip = request.client.host if request.client else "unknown"
    if not rate_limiter.check(client_ip):
        raise HTTPException(status_code=429, detail="Too many requests. Try again later.")
    if page < 1 or scale <= 0 or scale > 4:
        raise HTTPException(status_code=400, detail="Invalid render options.")
    if Path(file.filename or "").suffix.lower() != ".pdf":
        raise HTTPException(status_code=400, detail="Only PDF files can be rendered.")

    workspace = create_workspace(uuid.uuid4().hex)
    source = workspace.processing / "input.pdf"
    size = await _save_upload(file, source, settings.max_upload_bytes)
    if size <= 0:
        delete_workspace(workspace.job_id)
        raise HTTPException(status_code=400, detail="The file is empty.")

    try:
        import pymupdf

        document = pymupdf.open(str(source))
        if page > len(document):
            raise HTTPException(status_code=400, detail="Page does not exist.")
        pdf_page = document[page - 1]
        pdf_page.set_rotation(rotation % 360)
        pixmap = pdf_page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
        image = pixmap.tobytes("png")
        document.close()
        return Response(content=image, media_type="image/png")
    except HTTPException:
        raise
    except Exception as exc:
        raise ValueError("This page could not be rendered.") from exc
    finally:
        delete_workspace(workspace.job_id)


@router.get("/tools")
async def tools() -> dict[str, object]:
    return {"tools": list_tools()}


@router.get("/diagnostics")
async def diagnostics() -> dict[str, object]:
    """Report the live tool registry and optional dependency availability."""
    import importlib.util
    import shutil

    modules = {
        "fitz": "PyMuPDF",
        "PIL": "Pillow",
        "pikepdf": "pikepdf",
        "ocrmypdf": "OCRmyPDF",
        "weasyprint": "WeasyPrint",
        "pdf2docx": "pdf2docx",
        "pdfplumber": "pdfplumber",
        "openpyxl": "openpyxl",
        "pptx": "python-pptx",
        "docx": "python-docx",
        "deep_translator": "deep-translator",
        "cryptography": "cryptography",
    }
    binaries = {"libreoffice": "LibreOffice", "gs": "Ghostscript", "tesseract": "Tesseract"}
    installed = {
        label: bool(importlib.util.find_spec(module))
        for module, label in modules.items()
    }
    installed.update(
        {label: shutil.which(binary) is not None for binary, label in binaries.items()}
    )
    return {
        "registered_tools": len(PROCESSORS),
        "tools": [tool["slug"] for tool in list_tools()],
        "dependencies": installed,
        "missing_dependencies": [name for name, ok in installed.items() if not ok],
    }


@router.post("/jobs", status_code=202, response_model=JobAccepted)
async def create_job(
    request: Request,
    tool: str = Form(...),
    files: list[UploadFile] = File(...),
    options: str | None = Form(None),
) -> JobAccepted:
    client_ip = request.client.host if request.client else "unknown"
    if not rate_limiter.check(client_ip):
        raise HTTPException(status_code=429, detail="Too many requests. Try again later.")

    spec = get_tool(tool)
    if spec is None or tool not in PROCESSORS:
        raise HTTPException(status_code=400, detail="This tool is not available yet.")

    expected_count = MAX_FILES_PER_JOB if spec.multiple else 1
    if not 1 <= len(files) <= expected_count:
        raise HTTPException(
            status_code=400,
            detail=f"Upload between 1 and {expected_count} file(s).",
        )

    job_id = uuid.uuid4().hex
    token = secrets.token_urlsafe(24)
    workspace = create_workspace(job_id)
    inputs: list[dict[str, object]] = []
    total_size = 0

    try:
        for index, upload in enumerate(files):
            original = upload.filename or "upload"
            suffix = Path(original).suffix.lower()
            if suffix not in spec.accept:
                raise ValueError("Unsupported file type.")

            stored = f"{index:03d}_{secure_filename(original)}"
            destination = workspace.uploads / stored
            size = await _save_upload(upload, destination, settings.max_upload_bytes)
            with destination.open("rb") as handle:
                prefix = handle.read(16)

            validate_upload(original, prefix, size, set(spec.accept))
            total_size += size
            if total_size > settings.max_upload_bytes:
                raise ValueError("The total upload is too large.")

            inputs.append(
                {"stored": stored, "original": safe_download_name(original), "size": size}
            )
    except ValueError as exc:
        delete_workspace(job_id)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception:
        delete_workspace(job_id)
        raise HTTPException(status_code=400, detail="The upload could not be processed.")

    parsed_options: dict[str, object] = {}
    if options:
        try:
            parsed = json.loads(options)
            if not isinstance(parsed, dict):
                raise ValueError
            parsed_options = parsed
        except (json.JSONDecodeError, ValueError) as exc:
            delete_workspace(job_id)
            raise HTTPException(status_code=400, detail="Invalid processing options.") from exc

    db.create_job(job_id, tool, inputs, token, parsed_options)
    enqueue_job(job_id)
    return JobAccepted(
        job_id=job_id,
        tool=tool,
        status="queued",
        status_url=f"{settings.api_prefix}/jobs/{job_id}",
    )


@router.get("/jobs/{job_id}", response_model=JobResponse)
async def job_status(job_id: str) -> JobResponse:
    if not is_valid_job_id(job_id):
        raise HTTPException(status_code=400, detail="Invalid job id.")
    job = db.get_job(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found or expired.")

    download_url = None
    files: list[ResultFile] = []
    if job["status"] == "done":
        download_url = f"{settings.api_prefix}/jobs/{job_id}/download?token={job['token']}"
        try:
            stored_files = json.loads(job["outputs"] or "[]")
        except (json.JSONDecodeError, TypeError):
            stored_files = []
        if not stored_files and job["output_name"]:
            stored_files = [
                {
                    "name": job["output_name"],
                    "content_type": job["content_type"] or "application/octet-stream",
                    "size": job["size"] or 0,
                }
            ]
        files = [
            ResultFile(
                name=str(item.get("name", "output")),
                content_type=str(item.get("content_type", "application/octet-stream")),
                size=int(item.get("size", 0)),
            )
            for item in stored_files
            if isinstance(item, dict)
        ]
        if files:
            download_url += "&file=0"

    original_bytes = sum(int(item.get("size", 0)) for item in json.loads(job["inputs"] or "[]"))
    return JobResponse(
        job_id=job_id,
        tool=job["tool"],
        status=job["status"],
        created_at=job["created_at"],
        error=job["error"],
        output_name=job["output_name"],
        size=job["size"],
        download_url=download_url,
        files=files,
        original_bytes=original_bytes,
    )


@router.get("/jobs/{job_id}/download")
async def download_result(job_id: str, token: str = "", file: int = 0) -> FileResponse:
    if not is_valid_job_id(job_id):
        raise HTTPException(status_code=400, detail="Invalid job id.")

    job = db.get_job(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="File not found or expired.")
    if not secrets.compare_digest(token, job["token"]):
        raise HTTPException(status_code=403, detail="Invalid download link.")
    if job["status"] != "done":
        raise HTTPException(status_code=409, detail="This file is not ready yet.")
    if job["expires_at"] <= time.time():
        raise HTTPException(status_code=410, detail="This file has expired.")

    try:
        stored_files = json.loads(job["outputs"] or "[]")
    except (json.JSONDecodeError, TypeError):
        stored_files = []
    if not stored_files and job["output_name"]:
        stored_files = [
            {
                "name": job["output_name"],
                "content_type": job["content_type"] or "application/octet-stream",
            }
        ]
    if file < 0 or file >= len(stored_files):
        raise HTTPException(status_code=404, detail="File not found.")
    selected = stored_files[file]
    output_name = safe_download_name(str(selected.get("name", "output")))
    content_type = str(selected.get("content_type", "application/octet-stream"))

    workspace = workspace_for(job_id)
    output_path = (workspace.outputs / output_name).resolve()
    if output_path.parent != workspace.outputs.resolve() or not output_path.is_file():
        raise HTTPException(status_code=404, detail="File not found.")

    return FileResponse(
        path=str(output_path),
        filename=output_name,
        media_type=content_type,
    )
