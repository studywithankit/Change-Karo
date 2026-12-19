"""In-process async worker.

Implements the same job interface as the Celery worker so deployments can switch
backends with one environment variable. Jobs queued before a restart are recovered.
"""

from __future__ import annotations

import asyncio
from concurrent.futures import ThreadPoolExecutor

from app import db
from app.core.config import settings
from app.workers.runner import run_processor


class LocalWorker:
    def __init__(self) -> None:
        self._queue: asyncio.Queue[str] | None = None
        self._task: asyncio.Task[None] | None = None
        self._executor: ThreadPoolExecutor | None = None

    async def start(self) -> None:
        self._queue = asyncio.Queue()
        self._executor = ThreadPoolExecutor(max_workers=settings.max_workers)
        for job in db.list_jobs("queued"):
            self._queue.put_nowait(job["id"])
        self._task = asyncio.create_task(self._loop())

    def enqueue(self, job_id: str) -> None:
        if self._queue is None:
            raise RuntimeError("Worker is not running.")
        self._queue.put_nowait(job_id)

    async def _loop(self) -> None:
        assert self._queue is not None
        assert self._executor is not None
        loop = asyncio.get_running_loop()
        while True:
            job_id = await self._queue.get()
            try:
                await asyncio.wait_for(
                    loop.run_in_executor(self._executor, run_processor, job_id),
                    timeout=settings.job_timeout_seconds,
                )
            except asyncio.TimeoutError:
                db.mark_error(job_id, "Processing timed out. Try a smaller file.")
            except Exception:
                db.mark_error(job_id, "Processing failed. Try again.")
            finally:
                self._queue.task_done()

    async def stop(self) -> None:
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        if self._executor is not None:
            self._executor.shutdown(wait=False, cancel_futures=True)


worker = LocalWorker()
