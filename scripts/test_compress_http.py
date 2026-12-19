"""End-to-end HTTP test for Compress PDF in all three modes."""

from __future__ import annotations

import io
import random
import time

import httpx
from pypdf import PdfReader
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

BASE = "http://127.0.0.1:8000"


def make_image_pdf() -> bytes:
    from PIL import Image

    random.seed(7)
    image = Image.new("RGB", (900, 1200))
    image.putdata(
        [(random.randrange(256), random.randrange(256), random.randrange(256)) for _ in range(900 * 1200)]
    )
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    image_bytes = buffer.getvalue()

    pdf = io.BytesIO()
    c = canvas.Canvas(pdf, pagesize=A4)
    for _ in range(3):
        c.drawImage(ImageReader(io.BytesIO(image_bytes)), 30, 30, width=535, height=780)
        c.showPage()
    c.save()
    return pdf.getvalue()


def main() -> None:
    original = make_image_pdf()
    print(f"original: {len(original)} bytes")
    with httpx.Client(base_url=BASE, timeout=180) as client:
        for mode in ("low", "recommended", "high"):
            response = client.post(
                "/api/jobs",
                data={"tool": "compress-pdf", "options": '{"mode":"' + mode + '"}'},
                files={"files": ("images.pdf", original, "application/pdf")},
            )
            print(mode, "create", response.status_code)
            response.raise_for_status()
            job_id = response.json()["job_id"]

            deadline = time.time() + 150
            while time.time() < deadline:
                job = client.get(f"/api/jobs/{job_id}").json()
                if job["status"] in ("done", "error"):
                    break
                time.sleep(0.5)
            assert job["status"] == "done", job
            result = client.get(job["download_url"])
            assert result.status_code == 200, result.text[:200]
            assert job["files"][0]["name"] == "compressed.pdf", job["files"]
            pages = len(PdfReader(io.BytesIO(result.content)).pages)
            assert pages == 3, pages
            print(f"  {mode}: {len(result.content)} bytes, {pages} pages, OK")


if __name__ == "__main__":
    main()
