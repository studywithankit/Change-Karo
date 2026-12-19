"""Shared job runner used by both the local and Celery workers."""

from __future__ import annotations

import json
from pathlib import Path

from app import db
from app.core.storage import workspace_for
from app.processors import PROCESSORS


def run_processor(job_id: str) -> dict[str, str]:
    job = db.get_job(job_id)
    if job is None:
        return {"status": "missing"}

    processor = PROCESSORS.get(job["tool"])
    if processor is None:
        db.mark_error(job_id, "This tool is not available yet.")
        return {"status": "error"}

    db.set_processing(job_id)
    workspace = workspace_for(job_id)
    inputs: list[Path] = [
        workspace.uploads / item["stored"] for item in json.loads(job["inputs"])
    ]

    try:
        output = processor(inputs, json.loads(job["options"] or "{}"), workspace)
        files = []
        for item in output.files:
            if not item.path.is_file():
                raise RuntimeError("Processor did not produce an output file.")
            files.append(
                {
                    "name": item.name,
                    "content_type": item.content_type,
                    "size": item.path.stat().st_size,
                }
            )
        primary = output.primary
        db.mark_done(
            job_id,
            primary.name,
            primary.content_type,
            files[0]["size"],
            files,
        )
        return {"status": "done"}
    except ValueError as exc:
        message = str(exc)
        db.mark_error(job_id, message)
        return {"status": "error", "error": message}
    except Exception:
        db.mark_error(job_id, "Processing failed. Check the file and try again.")
        return {"status": "error", "error": "Processing failed."}
