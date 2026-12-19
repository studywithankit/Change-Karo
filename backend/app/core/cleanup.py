"""Expired-job cleanup: startup sweep + periodic sweep."""

from __future__ import annotations

import asyncio

from app import db
from app.core.config import settings
from app.core.storage import delete_workspace


async def sweep_once() -> None:
    for row in db.list_expired_jobs():
        try:
            delete_workspace(row["id"])
        finally:
            db.delete_job(row["id"])


async def cleanup_loop() -> None:
    while True:
        try:
            await sweep_once()
        except Exception:
            # Cleanup must never take down the API; retry on the next interval.
            pass
        await asyncio.sleep(settings.cleanup_interval_seconds)
