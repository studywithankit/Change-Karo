"""End-to-end smoke test for the running Merge PDF pipeline.

Run with the backend on http://127.0.0.1:8000:
    python scripts/smoke_test.py
"""

from __future__ import annotations

import io
import time

import httpx
from pypdf import PdfReader, PdfWriter

BASE_URL = "http://127.0.0.1:8000"


def make_pdf(pages: int) -> bytes:
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=200, height=200)
    buffer = io.BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


def main() -> None:
    with httpx.Client(base_url=BASE_URL, timeout=60) as client:
        health = client.get("/health")
        health.raise_for_status()
        print("health:", health.json())

        files = [
            ("files", ("part-one.pdf", make_pdf(2), "application/pdf")),
            ("files", ("part-two.pdf", make_pdf(3), "application/pdf")),
        ]
        response = client.post(
            "/api/jobs",
            data={"tool": "merge-pdf"},
            files=files,
        )
        response.raise_for_status()
        job = response.json()
        job_id = job["job_id"]
        print("job:", job_id)

        deadline = time.time() + 60
        while time.time() < deadline:
            status = client.get(f"/api/jobs/{job_id}").json()
            if status["status"] in ("done", "error"):
                break
            time.sleep(0.5)
        else:
            raise SystemExit("Job did not finish in time")

        if status["status"] == "error":
            raise SystemExit(f"Job failed: {status['error']}")

        result = client.get(status["download_url"])
        result.raise_for_status()
        pages = len(PdfReader(io.BytesIO(result.content)).pages)
        if pages != 5:
            raise SystemExit(f"Expected 5 pages, got {pages}")
        print(f"success: downloaded {len(result.content)} bytes, {pages} pages")


if __name__ == "__main__":
    main()
