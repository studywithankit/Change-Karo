"""Application settings.

Plain stdlib config so core modules can be imported and tested without loading
the full web stack (useful in restricted environments and CI).
"""

from __future__ import annotations

import os
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[3]


def _load_dotenv() -> None:
    path = ROOT_DIR / ".env"
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv()


def _integer(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except ValueError:
        return default


class Settings:
    app_name: str = os.getenv("APP_NAME", "ChangeKaro")
    environment: str = os.getenv("ENVIRONMENT", "development")
    api_prefix: str = "/api"

    max_upload_mb: int = _integer("MAX_UPLOAD_MB", 512)
    job_ttl_hours: int = _integer("JOB_TTL_HOURS", 1)
    output_ttl_hours: int = _integer("OUTPUT_TTL_HOURS", 6)
    cleanup_interval_seconds: int = _integer("CLEANUP_INTERVAL_SECONDS", 300)

    worker_backend: str = os.getenv("WORKER_BACKEND", "local").lower()
    max_workers: int = _integer("MAX_WORKERS", 2)
    job_timeout_seconds: int = _integer("JOB_TIMEOUT_SECONDS", 600)
    rate_limit_per_hour: int = _integer("RATE_LIMIT_PER_HOUR", 60)

    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    cors_origins: str = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")

    @property
    def root_dir(self) -> Path:
        return ROOT_DIR

    @property
    def storage_dir(self) -> Path:
        return ROOT_DIR / "storage"

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024


settings = Settings()
