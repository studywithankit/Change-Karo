"""Isolated per-job filesystem workspaces.

Every job gets its own directory under each storage class. Job IDs are validated
as 32-character hex strings, so user input can never influence a path segment.
"""

from __future__ import annotations

import shutil
from dataclasses import dataclass
from pathlib import Path

from app.core.config import settings
from app.core.security import is_valid_job_id


@dataclass(frozen=True)
class Workspace:
    job_id: str
    uploads: Path
    processing: Path
    outputs: Path
    temp: Path

    def paths(self) -> tuple[Path, ...]:
        return (self.uploads, self.processing, self.outputs, self.temp)


def workspace_for(job_id: str) -> Workspace:
    if not is_valid_job_id(job_id):
        raise ValueError("Invalid job id.")
    base = settings.storage_dir
    return Workspace(
        job_id=job_id,
        uploads=base / "uploads" / job_id,
        processing=base / "processing" / job_id,
        outputs=base / "outputs" / job_id,
        temp=base / "temp" / job_id,
    )


def create_workspace(job_id: str) -> Workspace:
    workspace = workspace_for(job_id)
    for path in workspace.paths():
        path.mkdir(parents=True, exist_ok=True)
    return workspace


def delete_workspace(job_id: str) -> None:
    for path in workspace_for(job_id).paths():
        shutil.rmtree(path, ignore_errors=True)


def ensure_storage_dirs() -> None:
    for name in ("uploads", "processing", "outputs", "temp"):
        (settings.storage_dir / name).mkdir(parents=True, exist_ok=True)
