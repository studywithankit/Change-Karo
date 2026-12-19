"""ChangeKaro API entry point."""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import db
from app.api.routes import router
from app.core.cleanup import cleanup_loop, sweep_once
from app.core.config import settings
from app.core.storage import ensure_storage_dirs
from app.workers import local


@asynccontextmanager
async def lifespan(application: FastAPI):
    from app.processors import PROCESSORS

    print(f"[ChangeKaro] Registered tools: {len(PROCESSORS)}")
    ensure_storage_dirs()
    db.init_db()
    db.requeue_stale_processing()
    await local.worker.start()
    await sweep_once()
    cleanup_task = asyncio.create_task(cleanup_loop())
    application.state.cleanup_task = cleanup_task
    try:
        yield
    finally:
        cleanup_task.cancel()
        try:
            await cleanup_task
        except asyncio.CancelledError:
            pass
        await local.worker.stop()


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(router)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    # Never expose stack traces, filesystem paths or internal details.
    return JSONResponse(status_code=500, content={"detail": "An unexpected error occurred."})


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": settings.app_name}
