"""Upload validation and safe-name helpers.

Phase 1 security baseline:
- extension allow-list per tool
- magic-byte verification (content must match the claimed extension)
- size limits
- cryptographically random stored filenames
- strict job-id validation (path traversal protection)
- simple in-memory per-IP rate limiting (Redis-backed later at scale)
"""

from __future__ import annotations

import re
import threading
import uuid
from collections import defaultdict
from pathlib import Path

from app.core.config import settings

JOB_ID_RE = re.compile(r"^[0-9a-f]{32}$")
SAFE_NAME_RE = re.compile(r"[^A-Za-z0-9._-]+")

MAGIC_PREFIXES: dict[str, tuple[bytes, ...]] = {
    "pdf": (b"%PDF-",),
    "zip": (b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"),
    "ole": (b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1",),
    "jpg": (b"\xff\xd8\xff",),
    "png": (b"\x89PNG\r\n\x1a\n",),
    "webp": (b"RIFF",),
}

EXTENSION_KIND: dict[str, str] = {
    ".pdf": "pdf",
    ".doc": "ole",
    ".docx": "zip",
    ".xls": "ole",
    ".xlsx": "zip",
    ".ppt": "ole",
    ".pptx": "zip",
    ".jpg": "jpg",
    ".jpeg": "jpg",
    ".png": "png",
    ".webp": "webp",
    ".htm": "text",
    ".html": "text",
}


def is_valid_job_id(job_id: str) -> bool:
    return bool(JOB_ID_RE.fullmatch(job_id))


def secure_filename(original: str) -> str:
    """Return an unpredictable stored filename, keeping only a safe extension."""
    suffix = Path(original or "").suffix.lower()
    if suffix not in EXTENSION_KIND:
        suffix = ".bin"
    return f"{uuid.uuid4().hex}{suffix}"


def safe_download_name(name: str) -> str:
    cleaned = SAFE_NAME_RE.sub("_", Path(name or "download").name).strip("._")
    return (cleaned or "download")[:120]


def validate_upload(
    filename: str,
    content_prefix: bytes,
    size: int,
    allowed_extensions: set[str],
    max_bytes: int | None = None,
) -> str:
    """Validate an upload. Raises ValueError with a user-safe message."""
    limit = max_bytes if max_bytes is not None else settings.max_upload_bytes
    extension = Path(filename or "").suffix.lower()

    if extension not in allowed_extensions:
        raise ValueError("Unsupported file type.")
    if size <= 0:
        raise ValueError("The file is empty.")
    if size > limit:
        raise ValueError("The file is too large.")

    kind = EXTENSION_KIND.get(extension)
    expected = MAGIC_PREFIXES.get(kind or "", ())
    if expected and not any(content_prefix.startswith(signature) for signature in expected):
        raise ValueError("File content does not match its extension.")

    if kind == "webp" and content_prefix[8:12] != b"WEBP":
        raise ValueError("File content does not match its extension.")

    return extension


class RateLimiter:
    """Minimal fixed-window limiter. Swap for Redis in multi-instance deployments."""

    def __init__(self, limit: int, window_seconds: int = 3600) -> None:
        self.limit = limit
        self.window = window_seconds
        self._hits: dict[str, list[float]] = defaultdict(list)
        self._lock = threading.Lock()

    def check(self, key: str) -> bool:
        import time

        now = time.monotonic()
        with self._lock:
            hits = [t for t in self._hits[key] if now - t < self.window]
            if len(hits) >= self.limit:
                self._hits[key] = hits
                return False
            hits.append(now)
            self._hits[key] = hits
            return True


rate_limiter = RateLimiter(settings.rate_limit_per_hour)
