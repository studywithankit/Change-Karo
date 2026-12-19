"""SQLite job metadata store. No user documents are stored in the database."""

from __future__ import annotations

import json
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from app.core.config import settings

DB_PATH: Path = settings.storage_dir / "jobs.sqlite3"


@contextmanager
def connection() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(DB_PATH, timeout=30, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA busy_timeout = 30000")
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    settings.storage_dir.mkdir(parents=True, exist_ok=True)
    with connection() as conn:
        conn.execute("PRAGMA journal_mode = WAL")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                tool TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at REAL NOT NULL,
                expires_at REAL NOT NULL,
                inputs TEXT NOT NULL DEFAULT '[]',
                options TEXT NOT NULL DEFAULT '{}',
                output_name TEXT,
                content_type TEXT,
                size INTEGER,
                outputs TEXT,
                token TEXT NOT NULL,
                error TEXT
            )
            """
        )
        columns = {row[1] for row in conn.execute("PRAGMA table_info(jobs)")}
        if "outputs" not in columns:
            conn.execute("ALTER TABLE jobs ADD COLUMN outputs TEXT")
        if "options" not in columns:
            conn.execute("ALTER TABLE jobs ADD COLUMN options TEXT NOT NULL DEFAULT '{}'")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_jobs_expires ON jobs(expires_at)")


def create_job(
    job_id: str,
    tool: str,
    inputs: list[dict[str, Any]],
    token: str,
    options: dict[str, Any] | None = None,
) -> None:
    now = time.time()
    expires = now + settings.output_ttl_hours * 3600
    with connection() as conn:
        conn.execute(
            """
            INSERT INTO jobs (id, tool, status, created_at, expires_at, inputs, token, options)
            VALUES (?, ?, 'queued', ?, ?, ?, ?, ?)
            """,
            (job_id, tool, now, expires, json.dumps(inputs), token, json.dumps(options or {})),
        )


def get_job(job_id: str) -> sqlite3.Row | None:
    with connection() as conn:
        return conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()


def list_jobs(status: str) -> list[sqlite3.Row]:
    with connection() as conn:
        return conn.execute("SELECT * FROM jobs WHERE status = ?", (status,)).fetchall()


def list_expired_jobs(now: float | None = None) -> list[sqlite3.Row]:
    now = now if now is not None else time.time()
    with connection() as conn:
        return conn.execute("SELECT id FROM jobs WHERE expires_at <= ?", (now,)).fetchall()


def set_processing(job_id: str) -> None:
    with connection() as conn:
        conn.execute(
            "UPDATE jobs SET status = 'processing', error = NULL WHERE id = ? AND status = 'queued'",
            (job_id,),
        )


def mark_done(job_id: str, output_name: str, content_type: str, size: int, outputs: list[dict[str, object]]) -> None:
    with connection() as conn:
        conn.execute(
            """
            UPDATE jobs
            SET status = 'done', output_name = ?, content_type = ?, size = ?, outputs = ?, error = NULL
            WHERE id = ?
            """,
            (output_name, content_type, size, json.dumps(outputs), job_id),
        )


def mark_error(job_id: str, error: str) -> None:
    with connection() as conn:
        conn.execute(
            "UPDATE jobs SET status = 'error', error = ? WHERE id = ?",
            (error[:500], job_id),
        )


def requeue_stale_processing() -> None:
    """Recover jobs interrupted by a restart so they are not left hanging."""
    with connection() as conn:
        conn.execute("UPDATE jobs SET status = 'queued' WHERE status = 'processing'")


def delete_job(job_id: str) -> None:
    with connection() as conn:
        conn.execute("DELETE FROM jobs WHERE id = ?", (job_id,))
