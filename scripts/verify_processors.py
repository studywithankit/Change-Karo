"""Exercise every registered processor.

Tools whose optional system/library dependencies are missing are reported as
SKIP rather than silently treated as working. Run from the project root:

    python scripts/verify_processors.py
"""

from __future__ import annotations

import importlib.util
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from pypdf import PdfReader, PdfWriter  # noqa: E402
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject  # noqa: E402

from app.core.storage import Workspace  # noqa: E402
from app.processors import PROCESSORS  # noqa: E402

WORKSPACE = Workspace(
    "0" * 32,
    ROOT / "storage" / "temp" / "verify" / "uploads",
    ROOT / "storage" / "temp" / "verify" / "processing",
    ROOT / "storage" / "temp" / "verify" / "outputs",
    ROOT / "storage" / "temp" / "verify" / "temp",
)
for path in WORKSPACE.paths():
    path.mkdir(parents=True, exist_ok=True)


def make_pdf(name: str, pages: int, text: str | None = None) -> Path:
    writer = PdfWriter()
    for _ in range(pages):
        page = writer.add_blank_page(width=300, height=400)
        if text:
            stream = DecodedStreamObject()
            stream.set_data(f"BT /F1 12 Tf 40 350 Td ({text}) Tj ET\n".encode())
            page[NameObject("/Contents")] = writer._add_object(stream)
            font = DictionaryObject(
                {
                    NameObject("/Type"): NameObject("/Font"),
                    NameObject("/Subtype"): NameObject("/Type1"),
                    NameObject("/BaseFont"): NameObject("/Helvetica"),
                }
            )
            resources = DictionaryObject(
                {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})}
            )
            page[NameObject("/Resources")] = resources
    path = WORKSPACE.uploads / name
    with path.open("wb") as handle:
        writer.write(handle)
    return path


SAMPLE = make_pdf("sample.pdf", 3, "ChangeKaro makes PDF processing simple and free for everyone.")
SECOND = make_pdf("sample-two.pdf", 2, "ChangeKaro keeps documents private and deletes them automatically.")
IMAGE = WORKSPACE.uploads / "sample.jpg"
if not IMAGE.exists():
    try:
        from PIL import Image

        IMAGE = WORKSPACE.uploads / "sample.png"
        Image.new("RGB", (120, 80), (230, 57, 70)).save(str(IMAGE))
    except Exception:
        IMAGE = None

HTML_SAMPLE = WORKSPACE.uploads / "sample.html"
HTML_SAMPLE.write_text("<h1>ChangeKaro</h1><p>Free PDF tools for everyone.</p>", encoding="utf-8")

DOCX_SAMPLE = WORKSPACE.uploads / "sample.docx"
XLSX_SAMPLE = WORKSPACE.uploads / "sample.xlsx"
PPTX_SAMPLE = WORKSPACE.uploads / "sample.pptx"
try:
    from docx import Document as DocxDocument
    from openpyxl import Workbook
    from pptx import Presentation

    doc = DocxDocument()
    doc.add_heading("ChangeKaro", 0)
    doc.add_paragraph("A free PDF toolkit.")
    doc.save(str(DOCX_SAMPLE))

    book = Workbook()
    sheet = book.active
    sheet.append(["Name", "City"])
    sheet.append(["Asha", "Delhi"])
    book.save(str(XLSX_SAMPLE))

    deck = Presentation()
    slide = deck.slides.add_slide(deck.slide_layouts[5])
    slide.shapes.title.text = "ChangeKaro"
    deck.save(str(PPTX_SAMPLE))
except Exception:
    DOCX_SAMPLE = XLSX_SAMPLE = PPTX_SAMPLE = None

TABLE_SAMPLE = WORKSPACE.uploads / "table.pdf"
try:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.platypus import SimpleDocTemplate, Table, TableStyle

    doc = SimpleDocTemplate(str(TABLE_SAMPLE), pagesize=A4)
    grid = Table([["Name", "Role", "City"], ["Asha", "Editor", "Delhi"], ["Ravi", "Designer", "Pune"]])
    grid.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 1, colors.black)]))
    doc.build([grid])
except Exception:
    TABLE_SAMPLE = SAMPLE


def has(module: str) -> bool:
    return importlib.util.find_spec(module) is not None


def binary(name: str) -> bool:
    return shutil.which(name) is not None


REQUIREMENTS = {
    "jpg-to-pdf": lambda: IMAGE is not None,  # pure-pypdf fallback handles JPG/PNG
    "word-to-pdf": lambda: DOCX_SAMPLE is not None,
    "excel-to-pdf": lambda: XLSX_SAMPLE is not None,
    "powerpoint-to-pdf": lambda: PPTX_SAMPLE is not None,
    "html-to-pdf": lambda: True,  # WeasyPrint or reportlab fallback
    "pdf-to-jpg": lambda: has("fitz"),
    "pdf-to-word": lambda: has("pdf2docx") or (has("fitz") and has("docx")),
    "pdf-to-excel": lambda: has("pdfplumber") and has("openpyxl"),
    "pdf-to-powerpoint": lambda: has("fitz") and has("pptx"),
    "pdf-to-pdfa": lambda: binary("gs"),
    "ocr-pdf": lambda: has("ocrmypdf") and binary("tesseract"),
    "page-numbers": lambda: True,  # falls back to pypdf annotations
    "watermark-pdf": lambda: True,
    "crop-pdf": lambda: True,
    "edit-pdf": lambda: True,
    "pdf-forms": lambda: True,
    "sign-pdf": lambda: True,
    "redact-pdf": lambda: has("fitz"),
    "translate-pdf": lambda: False,  # requires a reachable external translation service
    "protect-pdf": lambda: True,
}

OPTIONS = {
    "merge-pdf": {},
    "split-pdf": {"mode": "individual"},
    "remove-pages": {"pages": "2"},
    "extract-pages": {"pages": "1,3"},
    "organize-pdf": {"order": "3,1,2"},
    "rotate-pdf": {"angle": "90"},
    "compress-pdf": {"mode": "recommended"},
    "repair-pdf": {},
    "protect-pdf": {"password": "test123", "confirm_password": "test123"},
    "unlock-pdf": {"password": "test123"},
    "compare-pdf": {},
    "ai-summarizer": {"sentences": 3},
    "pdf-to-markdown": {},
    "jpg-to-pdf": {"orientation": "auto", "page_size": "fit", "margin": 0},
    "ocr-pdf": {"language": "eng"},
    "page-numbers": {"position": "bottom", "align": "center", "format": "Page {n}", "start": 1},
    "watermark-pdf": {"mode": "text", "text": "DRAFT", "position": "center", "opacity": 0.3},
    "crop-pdf": {"left": 5, "right": 5, "top": 5, "bottom": 5},
    "edit-pdf": {"operations": [{"type": "text", "page": 1, "x": 30, "y": 40, "text": "Added"}]},
    "pdf-forms": {"fields": {}},
    "sign-pdf": {"mode": "typed", "text": "Asha", "page": 1},
    "redact-pdf": {"text": "ChangeKaro"},
    "translate-pdf": {"source": "en", "target": "hi"},
}


def inputs_for(slug: str) -> list[Path]:
    if slug == "merge-pdf" or slug == "compare-pdf":
        return [SAMPLE, SECOND]
    if slug in {"unlock-pdf"}:
        return [WORKSPACE.outputs / "protected.pdf"]
    if slug == "jpg-to-pdf" and IMAGE:
        return [IMAGE]
    if slug == "html-to-pdf":
        return [HTML_SAMPLE]
    if slug == "pdf-to-excel":
        return [TABLE_SAMPLE]
    if slug == "word-to-pdf" and DOCX_SAMPLE:
        return [DOCX_SAMPLE]
    if slug == "excel-to-pdf" and XLSX_SAMPLE:
        return [XLSX_SAMPLE]
    if slug == "powerpoint-to-pdf" and PPTX_SAMPLE:
        return [PPTX_SAMPLE]
    return [SAMPLE]


def main() -> int:
    passed = skipped = failed = 0
    for slug, processor in PROCESSORS.items():
        requirement = REQUIREMENTS.get(slug, lambda: True)
        if not requirement():
            print(f"SKIP  {slug:22s} dependency not available")
            skipped += 1
            continue
        try:
            output = processor(inputs_for(slug), OPTIONS.get(slug, {}), WORKSPACE)
            item = output.primary
            if not item.path.is_file() or item.path.stat().st_size == 0:
                raise RuntimeError("no output file produced")
            print(f"PASS  {slug:22s} {item.name} ({item.path.stat().st_size} bytes)")
            passed += 1
        except Exception as exc:
            print(f"FAIL  {slug:22s} {type(exc).__name__}: {str(exc)[:140]}")
            failed += 1
    print(f"\n{passed} passed, {skipped} skipped, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
