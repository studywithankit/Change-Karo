"""Optimize operations: compress, repair, OCR."""

from __future__ import annotations

from pathlib import Path

from pypdf import PdfReader, PdfWriter

from app.core.storage import Workspace
from app.processors.base import Output


def compress_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    mode = str(options.get("mode", "recommended")).lower()
    if mode not in {"low", "recommended", "high"}:
        raise ValueError("Choose low, recommended or high compression.")

    source = input_paths[0]
    original_size = source.stat().st_size

    # Always try structural/stream compression first (works without extra engines).
    writer = PdfWriter(clone_from=str(source))
    try:
        writer.compress_identical_objects(remove_identicals=True, remove_orphans=True)
    except Exception:
        pass
    for page in writer.pages:
        try:
            page.compress_content_streams(level=9 if mode == "high" else 6)
        except TypeError:
            page.compress_content_streams()
    structural = workspace.processing / "compressed-structural.pdf"
    with structural.open("wb") as handle:
        writer.write(handle)

    candidates: list[Path] = [structural]

    # Higher modes also recompress embedded images, which is where most of the
    # size usually lives. Settings are deliberately conservative for quality.
    if mode in {"recommended", "high"}:
        try:
            import pymupdf

            document = pymupdf.open(str(source))
            if mode == "recommended":
                document.rewrite_images(dpi_target=150, quality=75)
            else:
                document.rewrite_images(dpi_target=96, quality=45)
            target = workspace.processing / "compressed-images.pdf"
            document.save(
                str(target),
                garbage=4,
                clean=True,
                deflate=True,
                deflate_images=True,
                deflate_fonts=True,
            )
            document.close()
            candidates.append(target)
        except Exception:
            pass

    # Never report a reduction that did not happen: keep the smallest usable file.
    best = min(candidates, key=lambda path: path.stat().st_size)
    if best.stat().st_size >= original_size:
        best = source

    target = workspace.outputs / "compressed.pdf"
    target.write_bytes(best.read_bytes())
    return Output.single(target, "compressed.pdf", "application/pdf")


def repair_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    source = input_paths[0]
    attempts: list[Path] = []

    try:
        reader = PdfReader(str(source), strict=False)
        writer = PdfWriter()
        for page in reader.pages:
            writer.add_page(page)
        target = workspace.processing / "recovered-pypdf.pdf"
        with target.open("wb") as handle:
            writer.write(handle)
        attempts.append(target)
    except Exception:
        pass

    try:
        import pikepdf

        with pikepdf.open(str(source)) as pdf:
            target = workspace.processing / "recovered-qpdf.pdf"
            pdf.save(str(target))
            attempts.append(target)
    except Exception:
        pass

    try:
        import pymupdf

        document = pymupdf.open(str(source))
        target = workspace.processing / "recovered-fitz.pdf"
        document.save(str(target), garbage=4, clean=True)
        document.close()
        attempts.append(target)
    except Exception:
        pass

    usable = [path for path in attempts if path.stat().st_size > 0]
    if not usable:
        raise ValueError("Recovery failed. This file may be too damaged to repair.")

    best = min(usable, key=lambda path: path.stat().st_size)
    target = workspace.outputs / "repaired.pdf"
    target.write_bytes(best.read_bytes())
    return Output.single(target, "repaired.pdf", "application/pdf")


def ocr_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    language = str(options.get("language", "eng"))
    if language not in {"eng", "hin", "eng+hin"}:
        raise ValueError("Choose English, Hindi or both.")

    target = workspace.outputs / "searchable.pdf"
    try:
        import ocrmypdf

        ocrmypdf.ocr(
            str(input_paths[0]),
            str(target),
            language=language,
            output_type="pdf",
            deskew=bool(options.get("deskew", False)),
            optimize=1,
            progress_bar=False,
        )
    except Exception as exc:
        raise ValueError(
            "OCR could not complete. Tesseract with the selected language data must be installed."
        ) from exc

    return Output.single(target, "searchable.pdf", "application/pdf")
