"""End-to-end HTTP test for PDF to Word against a running backend."""

from __future__ import annotations

import io
import time

import httpx
from docx import Document
from reportlab.pdfgen import canvas

BASE = "http://127.0.0.1:8000"


def make_pdf() -> bytes:
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer)
    pdf.setTitle("ChangeKaro test")
    pdf.drawString(72, 720, "Hello from ChangeKaro")
    pdf.drawString(72, 700, "This PDF was converted to a Word document.")
    pdf.drawString(72, 680, "Formatting is preserved where possible.")
    pdf.save()
    return buffer.getvalue()


def main() -> None:
    with httpx.Client(base_url=BASE, timeout=120) as client:
        diagnostics = client.get("/api/diagnostics").json()
        assert diagnostics["registered_tools"] == 32, diagnostics
        assert "pdf-to-word" in diagnostics["tools"]

        response = client.post(
            "/api/jobs",
            data={"tool": "pdf-to-word"},
            files={"files": ("sample.pdf", make_pdf(), "application/pdf")},
        )
        print("create:", response.status_code, response.text[:200])
        response.raise_for_status()
        job_id = response.json()["job_id"]

        deadline = time.time() + 90
        while time.time() < deadline:
            job = client.get(f"/api/jobs/{job_id}").json()
            if job["status"] in ("done", "error"):
                break
            time.sleep(0.5)
        else:
            raise SystemExit("Timed out waiting for the job")

        print("status:", job["status"], job.get("error"))
        assert job["status"] == "done", job
        assert job["files"][0]["name"].endswith(".docx")

        result = client.get(job["download_url"])
        result.raise_for_status()
        document = Document(io.BytesIO(result.content))
        text = "\n".join(paragraph.text for paragraph in document.paragraphs)
        print("downloaded:", len(result.content), "bytes")
        print("extracted text:", repr(text[:200]))
        assert "ChangeKaro" in text
        print("PDF -> WORD HTTP TEST: PASS")


if __name__ == "__main__":
    main()
