from __future__ import annotations

from typing import Any

from pydantic import BaseModel


class JobAccepted(BaseModel):
    job_id: str
    tool: str
    status: str
    status_url: str


class ResultFile(BaseModel):
    name: str
    content_type: str
    size: int


class JobResponse(BaseModel):
    job_id: str
    tool: str
    status: str
    created_at: float
    error: str | None = None
    output_name: str | None = None
    size: int | None = None
    download_url: str | None = None
    files: list[ResultFile] = []
    original_bytes: int = 0
