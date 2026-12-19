"""Format conversion processors."""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

from pypdf import PdfWriter

from app.core.storage import Workspace
from app.processors.base import Output, OutputFile
from app.processors.helpers import read_pdf, zip_outputs


def _merge_pdfs(paths: list[Path], target: Path) -> Path:
    writer = PdfWriter()
    for path in paths:
        reader = read_pdf(path)
        for page in reader.pages:
            writer.add_page(page)
    with target.open("wb") as handle:
        writer.write(handle)
    return target


def jpg_to_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        from PIL import Image, ImageOps
    except ImportError:
        from app.processors.pypdf_fallbacks import images_to_pdf

        return images_to_pdf(input_paths, options, workspace)

    margin = max(0, min(200, int(options.get("margin", 0))))
    orientation = str(options.get("orientation", "auto")).lower()
    page_size = str(options.get("page_size", "fit")).lower()
    resolution = 150.0

    frames: list[Image.Image] = []
    for path in input_paths:
        with Image.open(path) as opened:
            image = opened.convert("RGB")
        if margin:
            image = ImageOps.expand(image, border=margin, fill="white")
        if orientation in {"landscape", "portrait"}:
            width, height = image.size
            is_landscape = width >= height
            if (orientation == "landscape") != is_landscape:
                image = image.rotate(90, expand=True)
        if page_size in {"a4", "letter"}:
            canvas_width, canvas_height = ((2480, 3508) if page_size == "a4" else (2550, 3300))
            canvas = Image.new("RGB", (canvas_width, canvas_height), "white")
            image.thumbnail((canvas_width, canvas_height))
            canvas.paste(image, ((canvas_width - image.width) // 2, (canvas_height - image.height) // 2))
            image = canvas
        frames.append(image)

    target = workspace.outputs / "images.pdf"
    frames[0].save(
        str(target), "PDF", resolution=resolution, save_all=True, append_images=frames[1:]
    )
    return Output.single(target, "images.pdf", "application/pdf")


def _office_to_pdf_fallback(
    input_paths: list[Path], workspace: Workspace, name: str
) -> Output:
    """Render text/tables/slides with reportlab when LibreOffice is unavailable."""
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    from reportlab.lib.styles import getSampleStyleSheet

    styles = getSampleStyleSheet()
    produced: list[Path] = []

    for path in input_paths:
        target = workspace.processing / f"{path.stem}-fallback.pdf"
        story: list[object] = []
        suffix = path.suffix.lower()

        if suffix in {".docx", ".doc"}:
            try:
                from docx import Document

                document = Document(str(path))
                for paragraph in document.paragraphs:
                    if paragraph.text.strip():
                        story.append(Paragraph(paragraph.text[:2000], styles["Normal"]))
                        story.append(Spacer(1, 5))
                for table in document.tables:
                    rows = [[cell.text for cell in row.cells] for row in table.rows]
                    if rows:
                        grid = Table(rows, hAlign="LEFT")
                        grid.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.5, colors.grey)]))
                        story.append(grid)
            except Exception as exc:
                raise ValueError("The Word file could not be read.") from exc

        elif suffix in {".xlsx", ".xls"}:
            try:
                from openpyxl import load_workbook

                workbook = load_workbook(str(path), data_only=True, read_only=True)
                for sheet in workbook.worksheets:
                    story.append(Paragraph(sheet.title, styles["Heading2"]))
                    rows = [
                        ["" if cell is None else str(cell) for cell in row]
                        for row in sheet.iter_rows(values_only=True)
                    ]
                    if rows:
                        grid = Table(rows[:500], hAlign="LEFT")
                        grid.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.5, colors.grey)]))
                        story.append(grid)
                    story.append(Spacer(1, 12))
                workbook.close()
            except Exception as exc:
                raise ValueError("The spreadsheet could not be read.") from exc

        elif suffix in {".pptx", ".ppt"}:
            try:
                from pptx import Presentation

                presentation = Presentation(str(path))
                for slide in presentation.slides:
                    for shape in slide.shapes:
                        if shape.has_text_frame and shape.text_frame.text.strip():
                            story.append(Paragraph(shape.text_frame.text[:2000], styles["Normal"]))
                            story.append(Spacer(1, 6))
                    story.append(Spacer(1, 24))
            except Exception as exc:
                raise ValueError("The presentation could not be read.") from exc
        else:
            raise ValueError("Unsupported document type.")

        if not story:
            story.append(Paragraph("(no readable text found)", styles["Normal"]))
        SimpleDocTemplate(str(target), pagesize=landscape(A4)).build(story)
        produced.append(target)

    result = workspace.outputs / name
    if len(produced) == 1:
        result.write_bytes(produced[0].read_bytes())
    else:
        _merge_pdfs(produced, result)
    return Output.single(result, name, "application/pdf")


def _libreoffice_to_pdf(input_paths: list[Path], workspace: Workspace, name: str) -> Output:
    outdir = workspace.processing / "libreoffice"
    outdir.mkdir(parents=True, exist_ok=True)
    env = dict(os.environ)
    env["HOME"] = str(workspace.temp)
    try:
        result = subprocess.run(
            [
                "libreoffice",
                "--headless",
                "--norestore",
                "--convert-to",
                "pdf",
                "--outdir",
                str(outdir),
                *[str(path) for path in input_paths],
            ],
            env=env,
            capture_output=True,
            timeout=300,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return _office_to_pdf_fallback(input_paths, workspace, name)

    produced = sorted(outdir.glob("*.pdf"))
    if not produced:
        return _office_to_pdf_fallback(input_paths, workspace, name)

    target = workspace.outputs / name
    if len(produced) == 1:
        target.write_bytes(produced[0].read_bytes())
    else:
        _merge_pdfs(produced, target)
    return Output.single(target, name, "application/pdf")


def word_to_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    return _libreoffice_to_pdf(input_paths, workspace, "document.pdf")


def excel_to_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    return _libreoffice_to_pdf(input_paths, workspace, "spreadsheet.pdf")


def powerpoint_to_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    return _libreoffice_to_pdf(input_paths, workspace, "slides.pdf")


def _html_to_pdf_reportlab(input_paths: list[Path], workspace: Workspace) -> Output:
    """Basic HTML -> PDF fallback that works without GTK/Pango native libraries."""
    from html.parser import HTMLParser

    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.pagesizes import A4
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

    class Reader(HTMLParser):
        def __init__(self) -> None:
            super().__init__()
            self.parts: list[str] = []
            self.heading = False

        def handle_starttag(self, tag: str, attrs: object) -> None:
            if tag in {"h1", "h2", "h3", "h4", "h5", "h6", "p", "div", "br", "li", "tr"}:
                self.parts.append("\n")
            if tag in {"h1", "h2", "h3"}:
                self.heading = True

        def handle_endtag(self, tag: str) -> None:
            if tag in {"h1", "h2", "h3"}:
                self.heading = False

        def handle_data(self, data: str) -> None:
            text = data.strip()
            if not text:
                return
            self.parts.append(f"<b>{text}</b>" if self.heading else text)

    styles = getSampleStyleSheet()
    produced: list[Path] = []
    for path in input_paths:
        reader = Reader()
        reader.feed(path.read_text(encoding="utf-8", errors="ignore"))
        target = workspace.processing / f"{path.stem}.pdf"
        document = SimpleDocTemplate(str(target), pagesize=A4)
        story: list[object] = []
        for line in "".join(reader.parts).split("\n"):
            line = line.strip()
            if line:
                story.append(Paragraph(line[:1000], styles["Normal"]))
                story.append(Spacer(1, 6))
        if not story:
            story.append(Paragraph("(empty document)", styles["Normal"]))
        document.build(story)
        produced.append(target)

    target = workspace.outputs / "webpage.pdf"
    if len(produced) == 1:
        target.write_bytes(produced[0].read_bytes())
    else:
        _merge_pdfs(produced, target)
    return Output.single(target, "webpage.pdf", "application/pdf")


def html_to_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        from weasyprint import HTML

        def _safe_url_fetcher(url: str, *args, **kwargs):
            # Block external HTTP(S) and local file:// SSRF during HTML-to-PDF rendering.
            raise ValueError(f"External or local resource access is disabled: {url}")

        produced: list[Path] = []
        for path in input_paths:
            target = workspace.processing / f"{path.stem}.pdf"
            HTML(filename=str(path), url_fetcher=_safe_url_fetcher).write_pdf(str(target))
            produced.append(target)

        target = workspace.outputs / "webpage.pdf"
        if len(produced) == 1:
            target.write_bytes(produced[0].read_bytes())
        else:
            _merge_pdfs(produced, target)
        return Output.single(target, "webpage.pdf", "application/pdf")
    except Exception:
        return _html_to_pdf_reportlab(input_paths, workspace)


def pdf_to_jpg(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        import fitz
    except Exception as exc:
        raise ValueError("Image rendering is unavailable on this server.") from exc

    quality = str(options.get("quality", "medium")).lower()
    scale = {"low": 1.0, "medium": 1.5, "high": 2.5}.get(quality, 1.5)
    image_format = str(options.get("format", "jpg")).lower()
    extension = "png" if image_format == "png" else "jpg"

    document = fitz.open(str(input_paths[0]))
    produced: list[OutputFile] = []
    for index, page in enumerate(document, start=1):
        pixmap = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
        name = f"page-{index}.{extension}"
        path = workspace.outputs / name
        if extension == "png":
            pixmap.save(str(path))
        else:
            pixmap.save(str(path), jpg_quality=88)
        produced.append(OutputFile(path, name, "image/png" if extension == "png" else "image/jpeg"))
    document.close()

    if len(produced) == 1:
        item = produced[0]
        return Output.single(item.path, item.name, item.content_type)
    archive = zip_outputs([(item.path, item.name) for item in produced], workspace.outputs, "pages.zip")
    return Output.single(archive, "pages.zip", "application/zip")


def pdf_to_word(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    target = workspace.outputs / "document.docx"
    try:
        from pdf2docx import Converter

        converter = Converter(str(input_paths[0]))
        converter.convert(str(target), start=0, end=None)
        converter.close()
    except Exception:
        # Fallback: extract readable text into a simple DOCX.
        try:
            import fitz
            from docx import Document

            document = fitz.open(str(input_paths[0]))
            word = Document()
            for page in document:
                word.add_paragraph(page.get_text("text"))
            word.save(str(target))
            document.close()
        except Exception as exc:
            raise ValueError(
                "Conversion failed. Scanned PDFs need OCR before they can be converted to Word."
            ) from exc
    return Output.single(target, "document.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")


def pdf_to_excel(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        import pdfplumber
        from openpyxl import Workbook
    except Exception as exc:
        raise ValueError("Spreadsheet extraction is unavailable on this server.") from exc

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Extracted tables"
    row_index = 1
    try:
        with pdfplumber.open(str(input_paths[0])) as pdf:
            for page in pdf.pages:
                for table in page.extract_tables() or []:
                    for row in table:
                        for column_index, value in enumerate(row, start=1):
                            sheet.cell(row=row_index, column=column_index, value=value or "")
                        row_index += 1
                    row_index += 1
    except Exception as exc:
        raise ValueError("Tables could not be extracted from this PDF.") from exc

    if row_index == 1:
        raise ValueError("No tables were found in this document.")

    target = workspace.outputs / "tables.xlsx"
    workbook.save(str(target))
    return Output.single(target, "tables.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")


def pdf_to_powerpoint(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        import fitz
        from pptx import Presentation
        from pptx.util import Inches
    except Exception as exc:
        raise ValueError("Slide generation is unavailable on this server.") from exc

    document = fitz.open(str(input_paths[0]))
    presentation = Presentation()
    for page in document:
        pixmap = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
        image_path = workspace.temp / f"slide-{page.number + 1}.jpg"
        pixmap.save(str(image_path), jpg_quality=90)
        slide = presentation.slides.add_slide(presentation.slide_layouts[6])
        slide.shapes.add_picture(
            str(image_path), Inches(0), Inches(0), width=presentation.slide_width
        )
    document.close()

    target = workspace.outputs / "slides.pptx"
    presentation.save(str(target))
    return Output.single(target, "slides.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation")


def pdf_to_pdfa(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    level = str(options.get("level", "2b")).lower()
    pdfa_value = "1" if level.startswith("1") else "2"
    target = workspace.outputs / "archival.pdf"
    try:
        result = subprocess.run(
            [
                "gs",
                "-dPDFA",
                pdfa_value,
                "-dBATCH",
                "-dNOPAUSE",
                "-dQUIET",
                "-sDEVICE=pdfwrite",
                "-dPDFACompatibilityPolicy=1",
                "-sColorConversionStrategy=RGB",
                f"-sOutputFile={target}",
                str(input_paths[0]),
            ],
            capture_output=True,
            timeout=300,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise ValueError("PDF/A conversion is unavailable on this server.") from exc

    if result.returncode != 0 or not target.is_file():
        raise ValueError("This document could not be converted to PDF/A.")
    return Output.single(target, "archival.pdf", "application/pdf")
