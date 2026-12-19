"""End-to-end HTTP test for Edit PDF annotations."""

from __future__ import annotations

import io
import json
import time

import httpx
from pypdf import PdfReader
from reportlab.pdfgen import canvas

BASE = "http://127.0.0.1:8000"


def make_pdf() -> bytes:
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer)
    pdf.drawString(72, 720, "Original document text")
    pdf.save()
    return buffer.getvalue()


def main() -> None:
    operations = [
        {"type": "text", "page": 1, "x": 72, "y": 680, "text": "Inserted by Edit PDF", "size": 14, "color": "#E63946"},
        {"type": "rect", "page": 1, "x": 60, "y": 640, "x2": 300, "y2": 660, "color": "#16A36A"},
        {"type": "line", "page": 1, "x": 60, "y": 620, "x2": 300, "y2": 620, "color": "#242424"},
        {"type": "annotation", "page": 1, "x": 60, "y": 580, "x2": 260, "y2": 620, "text": "A note"},
        {"type": "freehand", "page": 1, "points": [{"x": 60, "y": 560}, {"x": 120, "y": 540}, {"x": 180, "y": 565}]},
        {"type": "circle", "page": 1, "x": 60, "y": 500, "x2": 160, "y2": 550, "color": "#E63946"},
        {"type": "arrow", "page": 1, "x": 60, "y": 480, "x2": 220, "y2": 460, "color": "#16A36A"},
        {"type": "highlight-box", "page": 1, "x": 60, "y": 440, "x2": 260, "y2": 462},
        {"type": "textbox", "page": 1, "x": 60, "y": 400, "x2": 260, "y2": 435, "text": "TextBox content", "size": 12},
    ]
    with httpx.Client(base_url=BASE, timeout=120) as client:
        response = client.post(
            "/api/jobs",
            data={"tool": "edit-pdf", "options": json.dumps({"operations": operations})},
            files={"files": ("doc.pdf", make_pdf(), "application/pdf")},
        )
        print("create:", response.status_code, response.text[:300])
        response.raise_for_status()
        job_id = response.json()["job_id"]

        deadline = time.time() + 60
        while time.time() < deadline:
            job = client.get(f"/api/jobs/{job_id}").json()
            if job["status"] in ("done", "error"):
                break
            time.sleep(0.5)
        print("status:", job["status"], "error:", job.get("error"))
        assert job["status"] == "done", job

        result = client.get(job["download_url"])
        assert result.status_code == 200, result.text[:200]
        pages = len(PdfReader(io.BytesIO(result.content)).pages)
        print(f"downloaded {len(result.content)} bytes, {pages} pages")
        assert pages == 1
        print("EDIT PDF HTTP TEST: PASS")


def test_rotation() -> None:
    from reportlab.lib.pagesizes import A4, landscape

    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer)
    pdf.setPageSize(A4)
    pdf.drawString(72, 720, "Portrait page")
    pdf.showPage()
    pdf.setPageSize(landscape(A4))
    pdf.drawString(72, 500, "Landscape page")
    pdf.showPage()
    pdf.setPageSize(A4)
    pdf.drawString(72, 720, "Last page")
    pdf.showPage()
    pdf.save()
    source = buffer.getvalue()

    with httpx.Client(base_url=BASE, timeout=120) as client:
        response = client.post(
            "/api/jobs",
            data={"tool": "edit-pdf", "options": json.dumps({"operations": [], "rotations": {"1": 90, "2": 180}})},
            files={"files": ("rot.pdf", source, "application/pdf")},
        )
        print("rotation create:", response.status_code)
        response.raise_for_status()
        job_id = response.json()["job_id"]
        deadline = time.time() + 60
        while time.time() < deadline:
            job = client.get(f"/api/jobs/{job_id}").json()
            if job["status"] in ("done", "error"):
                break
            time.sleep(0.5)
        assert job["status"] == "done", job
        result = client.get(job["download_url"])
        assert result.status_code == 200
        reader = PdfReader(io.BytesIO(result.content))
        values = [int(page.get("/Rotate", 0)) % 360 for page in reader.pages]
        print("rotations:", values)
        assert values == [90, 180, 0], values
        print("ROTATION HTTP TEST: PASS")


if __name__ == "__main__":
    main()
    test_rotation()
