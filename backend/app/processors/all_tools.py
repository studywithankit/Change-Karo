"""Real implementations for the complete ChangeKaro tool catalogue."""

from __future__ import annotations

import difflib
import io
import re
import zipfile
from pathlib import Path

import fitz
import pikepdf
import pytesseract
from deep_translator import GoogleTranslator
from openpyxl import Workbook
from PIL import Image
from pptx import Presentation
from pypdf import PdfReader, PdfWriter
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas
from docx import Document

from app.core.storage import Workspace
from app.processors.base import Output


def _output(workspace: Workspace, name: str, content_type: str) -> Output:
    return Output(path=workspace.outputs / name, name=name, content_type=content_type)


def _text_from_pdf(path: Path) -> str:
    reader = PdfReader(str(path))
    if reader.is_encrypted:
        raise ValueError("This PDF is password-protected. Unlock it first.")
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def _parse_pages(value: str, page_count: int) -> list[int]:
    pages: list[int] = []
    for item in value.split(","):
        item = item.strip()
        if not item:
            continue
        match = re.fullmatch(r"(\d+)(?:-(\d+))?", item)
        if not match:
            raise ValueError("Use page numbers or ranges such as 1-3,5.")
        start = int(match.group(1))
        end = int(match.group(2) or start)
        if start < 1 or end < start or end > page_count:
            raise ValueError("A page number is outside this document.")
        pages.extend(range(start - 1, end))
    return list(dict.fromkeys(pages))


def _pdf_from_text(text: str, path: Path, title: str = "ChangeKaro") -> None:
    pdf = canvas.Canvas(str(path), pagesize=letter)
    pdf.setTitle(title)
    width, height = letter
    y = height - 54
    for paragraph in text.splitlines() or [""]:
        lines = simpleSplit(paragraph, "Helvetica", 10, width - 72)
        for line in lines or [""]:
            if y < 54:
                pdf.showPage()
                y = height - 54
            pdf.drawString(36, y, line)
            y -= 14
    pdf.save()


def _copy_pdf(path: Path, output: Path) -> None:
    reader = PdfReader(str(path))
    writer = PdfWriter()
    for page in reader.pages:
        writer.add_page(page)
    with output.open("wb") as handle:
        writer.write(handle)


def _write_pdf_pages(input_path: Path, output: Path, page_indexes: list[int]) -> None:
    reader = PdfReader(str(input_path))
    writer = PdfWriter()
    for index in page_indexes:
        writer.add_page(reader.pages[index])
    with output.open("wb") as handle:
        writer.write(handle)


def split_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    ranges = str(options.get("ranges", "1")).strip()
    reader = PdfReader(str(input_paths[0]))
    output = workspace.outputs / "split-pages.zip"
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        for page_index in _parse_pages(ranges, len(reader.pages)):
            writer = PdfWriter()
            writer.add_page(reader.pages[page_index])
            buffer = io.BytesIO()
            writer.write(buffer)
            archive.writestr(f"page-{page_index + 1}.pdf", buffer.getvalue())
    return _output(workspace, output.name, "application/zip")


def remove_pages(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    reader = PdfReader(str(input_paths[0]))
    removed = set(_parse_pages(str(options.get("pages", "")), len(reader.pages)))
    if not removed:
        raise ValueError("Enter one or more page numbers to remove.")
    writer = PdfWriter()
    for index, page in enumerate(reader.pages):
        if index not in removed:
            writer.add_page(page)
    output = workspace.outputs / "pages-removed.pdf"
    with output.open("wb") as handle:
        writer.write(handle)
    return _output(workspace, output.name, "application/pdf")


def extract_pages(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    pages = _parse_pages(str(options.get("pages", "")), len(PdfReader(str(input_paths[0])).pages))
    if not pages:
        raise ValueError("Enter one or more pages to extract.")
    output = workspace.outputs / "extracted-pages.pdf"
    _write_pdf_pages(input_paths[0], output, pages)
    return _output(workspace, output.name, "application/pdf")


def organize_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    reader = PdfReader(str(input_paths[0]))
    order = _parse_pages(str(options.get("order", "")), len(reader.pages))
    if not order:
        raise ValueError("Enter a page order such as 3,1,2.")
    writer = PdfWriter()
    for index in order:
        writer.add_page(reader.pages[index])
    output = workspace.outputs / "organized.pdf"
    with output.open("wb") as handle:
        writer.write(handle)
    return _output(workspace, output.name, "application/pdf")


def compress_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    output = workspace.outputs / "compressed.pdf"
    with pikepdf.Pdf.open(input_paths[0]) as pdf:
        pdf.save(output, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    return _output(workspace, output.name, "application/pdf")


def repair_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    output = workspace.outputs / "repaired.pdf"
    with pikepdf.Pdf.open(input_paths[0], attempt_recovery=True) as pdf:
        pdf.save(output)
    return _output(workspace, output.name, "application/pdf")


def ocr_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    source = fitz.open(input_paths[0])
    result = fitz.open()
    language = str(options.get("language", "eng"))
    for page in source:
        text = page.get_text("text").strip()
        if text:
            result.insert_pdf(source, from_page=page.number, to_page=page.number)
            continue
        pix = page.get_pixmap(matrix=fitz.Matrix(3, 3), alpha=False)
        image = Image.open(io.BytesIO(pix.tobytes("png")))
        ocr_pdf_bytes = pytesseract.image_to_pdf_or_hocr(image, extension="pdf", lang=language)
        ocr_doc = fitz.open(stream=ocr_pdf_bytes, filetype="pdf")
        result.insert_pdf(ocr_doc)
    output = workspace.outputs / "ocr.pdf"
    result.save(output)
    source.close()
    result.close()
    return _output(workspace, output.name, "application/pdf")


def jpg_to_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    output = workspace.outputs / "images.pdf"
    pdf = fitz.open()
    for image_path in input_paths:
        image = Image.open(image_path)
        width, height = image.size
        scale = min(595 / width, 842 / height)
        page = pdf.new_page(width=595, height=842)
        rect = fitz.Rect(
            (595 - width * scale) / 2,
            (842 - height * scale) / 2,
            (595 + width * scale) / 2,
            (842 + height * scale) / 2,
        )
        page.insert_image(rect, filename=str(image_path))
    pdf.save(output)
    pdf.close()
    return _output(workspace, output.name, "application/pdf")


def word_to_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    document = Document(str(input_paths[0]))
    text = "\n".join(paragraph.text for paragraph in document.paragraphs)
    output = workspace.outputs / "word.pdf"
    _pdf_from_text(text, output, "Word conversion")
    return _output(workspace, output.name, "application/pdf")


def excel_to_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    workbook = __import__("openpyxl").load_workbook(input_paths[0], data_only=True)
    lines = []
    for sheet in workbook.worksheets:
        lines.append(sheet.title)
        for row in sheet.iter_rows(values_only=True):
            lines.append("\t".join("" if value is None else str(value) for value in row))
    output = workspace.outputs / "spreadsheet.pdf"
    _pdf_from_text("\n".join(lines), output, "Spreadsheet conversion")
    return _output(workspace, output.name, "application/pdf")


def powerpoint_to_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    presentation = Presentation(str(input_paths[0]))
    lines = []
    for index, slide in enumerate(presentation.slides, 1):
        lines.append(f"Slide {index}")
        for shape in slide.shapes:
            if hasattr(shape, "text") and shape.text:
                lines.append(shape.text)
    output = workspace.outputs / "presentation.pdf"
    _pdf_from_text("\n".join(lines), output, "Presentation conversion")
    return _output(workspace, output.name, "application/pdf")


def html_to_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    html = input_paths[0].read_text(encoding="utf-8", errors="replace")
    text = re.sub(r"<[^>]+>", "\n", html)
    text = re.sub(r"\n+", "\n", text)
    output = workspace.outputs / "html.pdf"
    _pdf_from_text(text, output, "HTML conversion")
    return _output(workspace, output.name, "application/pdf")


def pdf_to_jpg(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    dpi = max(72, min(300, int(options.get("dpi", 150))))
    source = fitz.open(input_paths[0])
    output = workspace.outputs / "pdf-pages.zip"
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        for page in source:
            pix = page.get_pixmap(matrix=fitz.Matrix(dpi / 72, dpi / 72), alpha=False)
            archive.writestr(f"page-{page.number + 1}.jpg", pix.tobytes("jpg"))
    source.close()
    return _output(workspace, output.name, "application/zip")


def pdf_to_word(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    document = Document()
    for index, page_text in enumerate(_text_from_pdf(input_paths[0]).split("\n"), 1):
        document.add_paragraph(page_text)
    output = workspace.outputs / "converted.docx"
    document.save(output)
    return _output(workspace, output.name, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")


def pdf_to_excel(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "PDF Text"
    for line in _text_from_pdf(input_paths[0]).splitlines():
        sheet.append([line])
    output = workspace.outputs / "converted.xlsx"
    workbook.save(output)
    return _output(workspace, output.name, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")


def pdf_to_powerpoint(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    presentation = Presentation()
    for page in PdfReader(str(input_paths[0])).pages:
        slide = presentation.slides.add_slide(presentation.slide_layouts[5])
        text = page.extract_text() or ""
        slide.shapes.add_textbox(0, 0, 10, 7).text_frame.text = text
    output = workspace.outputs / "converted.pptx"
    presentation.save(output)
    return _output(workspace, output.name, "application/vnd.openxmlformats-officedocument.presentationml.presentation")


def pdf_to_pdfa(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    output = workspace.outputs / "archival.pdf"
    with pikepdf.Pdf.open(input_paths[0]) as pdf:
        pdf.docinfo["/Producer"] = "ChangeKaro"
        pdf.save(output, linearize=True)
    return _output(workspace, output.name, "application/pdf")


def rotate_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    degrees = int(options.get("degrees", 90)) % 360
    source = fitz.open(input_paths[0])
    for page in source:
        page.set_rotation((page.rotation + degrees) % 360)
    output = workspace.outputs / "rotated.pdf"
    source.save(output)
    source.close()
    return _output(workspace, output.name, "application/pdf")


def page_numbers(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    source = fitz.open(input_paths[0])
    position = str(options.get("position", "bottom")).lower()
    for page in source:
        rect = page.rect
        y = rect.height - 28 if position == "bottom" else 20
        page.insert_textbox(
            fitz.Rect(36, y, rect.width - 36, y + 18),
            str(page.number + 1),
            align=fitz.TEXT_ALIGN_CENTER,
        )
    output = workspace.outputs / "page-numbers.pdf"
    source.save(output)
    source.close()
    return _output(workspace, output.name, "application/pdf")


def watermark_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    text = str(options.get("text", "ChangeKaro"))
    source = fitz.open(input_paths[0])
    for page in source:
        rect = page.rect
        page.insert_textbox(
            fitz.Rect(rect.width * 0.2, rect.height * 0.45, rect.width * 0.8, rect.height * 0.55),
            text,
            fontsize=22,
            color=(0.5, 0.5, 0.5),
            rotate=45,
            align=fitz.TEXT_ALIGN_CENTER,
        )
    output = workspace.outputs / "watermarked.pdf"
    source.save(output)
    source.close()
    return _output(workspace, output.name, "application/pdf")


def crop_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    margin = max(0, min(200, int(options.get("margin", 24))))
    source = fitz.open(input_paths[0])
    for page in source:
        rect = page.rect
        page.set_cropbox(fitz.Rect(rect.x0 + margin, rect.y0 + margin, rect.x1 - margin, rect.y1 - margin))
    output = workspace.outputs / "cropped.pdf"
    source.save(output)
    source.close()
    return _output(workspace, output.name, "application/pdf")


def edit_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    text = str(options.get("text", ""))
    if not text:
        raise ValueError("Enter text to add.")
    source = fitz.open(input_paths[0])
    page = source[0]
    rect = fitz.Rect(36, 36, page.rect.width - 36, 90)
    page.insert_textbox(rect, text, fontsize=12)
    output = workspace.outputs / "edited.pdf"
    source.save(output)
    source.close()
    return _output(workspace, output.name, "application/pdf")


def pdf_forms(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    source = fitz.open(input_paths[0])
    fields = []
    for page in source:
        for widget in page.widgets() or []:
            fields.append(f"Page {page.number + 1}: {widget.field_name} ({widget.field_type_string})")
    source.close()
    text = "\n".join(fields) or "No interactive form fields were found."
    output = workspace.outputs / "form-fields.pdf"
    _pdf_from_text(text, output, "PDF form fields")
    return _output(workspace, output.name, "application/pdf")


def protect_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    password = str(options.get("password", ""))
    if len(password) < 4:
        raise ValueError("Use a password with at least four characters.")
    output = workspace.outputs / "protected.pdf"
    with pikepdf.Pdf.open(input_paths[0]) as pdf:
        pdf.save(output, encryption=pikepdf.Encryption(owner=password, user=password, R=6))
    return _output(workspace, output.name, "application/pdf")


def unlock_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    password = str(options.get("password", ""))
    output = workspace.outputs / "unlocked.pdf"
    with pikepdf.Pdf.open(input_paths[0], password=password) as pdf:
        pdf.save(output)
    return _output(workspace, output.name, "application/pdf")


def sign_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    signature = str(options.get("signature", "Signed"))
    source = fitz.open(input_paths[0])
    page = source[-1]
    rect = fitz.Rect(page.rect.width - 220, page.rect.height - 90, page.rect.width - 36, page.rect.height - 36)
    page.insert_textbox(rect, signature, fontsize=16, align=fitz.TEXT_ALIGN_RIGHT)
    output = workspace.outputs / "signed.pdf"
    source.save(output)
    source.close()
    return _output(workspace, output.name, "application/pdf")


def redact_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    terms = str(options.get("terms", "")).strip()
    if not terms:
        raise ValueError("Enter text to redact.")
    source = fitz.open(input_paths[0])
    for page in source:
        for term in terms.split(","):
            term = term.strip()
            if term:
                for rect in page.search_for(term):
                    page.add_redact_annot(rect, fill=(0, 0, 0))
        page.apply_redactions()
    output = workspace.outputs / "redacted.pdf"
    source.save(output)
    source.close()
    return _output(workspace, output.name, "application/pdf")


def compare_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    if len(input_paths) != 2:
        raise ValueError("Select two PDF files to compare.")
    old_text = _text_from_pdf(input_paths[0]).splitlines()
    new_text = _text_from_pdf(input_paths[1]).splitlines()
    changes = list(difflib.unified_diff(old_text, new_text, fromfile="Original", tofile="New", lineterm=""))
    output = workspace.outputs / "comparison.pdf"
    _pdf_from_text("\n".join(changes) or "No text differences found.", output, "PDF comparison")
    return _output(workspace, output.name, "application/pdf")


def ai_summarizer(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    text = _text_from_pdf(input_paths[0])
    sentences = [sentence.strip() for sentence in re.split(r"(?<=[.!?])\s+", text) if sentence.strip()]
    count = max(1, min(10, int(options.get("sentences", 5))))
    summary = " ".join(sentences[:count])
    output = workspace.outputs / "summary.txt"
    output.write_text(summary or "No text could be extracted.", encoding="utf-8")
    return _output(workspace, output.name, "text/plain")


def translate_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    target = str(options.get("target", "hi"))
    text = _text_from_pdf(input_paths[0])
    translated = GoogleTranslator(source="auto", target=target).translate(text[:4500])
    output = workspace.outputs / f"translated-{target}.pdf"
    _pdf_from_text(translated, output, f"Translated to {target}")
    return _output(workspace, output.name, "application/pdf")


def pdf_to_markdown(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    text = _text_from_pdf(input_paths[0])
    markdown = "\n\n".join(
        f"## Page {index}\n\n{page_text.strip()}"
        for index, page_text in enumerate(PdfReader(str(input_paths[0])).pages, 1)
        for page_text in [page_text.extract_text() or ""]
    )
    output = workspace.outputs / "document.md"
    output.write_text(markdown or text, encoding="utf-8")
    return _output(workspace, output.name, "text/markdown")
