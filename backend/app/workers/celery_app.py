"""Optional Celery backend for multi-instance / high-concurrency deployments.

Activate with WORKER_BACKEND=celery and run:
    celery -A app.workers.celery_app.celery_app worker --loglevel=info --concurrency=2
"""

from __future__ import annotations

from celery import Celery

from app.core.config import settings

celery_app = Celery(
    "changekaro",
    broker=settings.redis_url,
    backend=settings.redis_url,
)
celery_app.conf.update(
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    task_time_limit=settings.job_timeout_seconds,
    task_soft_time_limit=max(30, settings.job_timeout_seconds - 30),
)


@celery_app.task(name="changekaro.process_job")
def process_job(job_id: str) -> dict[str, str]:
    from app.workers.runner import run_processor

    return run_processor(job_id)
