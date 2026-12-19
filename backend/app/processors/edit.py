"""Editing processors: numbering, watermark, crop, annotations, forms, signature."""

from __future__ import annotations

import io
import json
from pathlib import Path

from app.core.storage import Workspace
from app.processors.base import Output
from app.processors.helpers import parse_pages, read_pdf, write_pdf, writer_for_pages


def _document(path: Path):
    try:
        import fitz
    except Exception as exc:
        raise ValueError("PDF editing is unavailable on this server.") from exc
    return fitz.open(str(path))


def _color(value: object, opacity: float = 1.0) -> tuple[float, float, float]:
    text = str(value or "#000000").lstrip("#")
    if len(text) != 6:
        return (0.0, 0.0, 0.0)
    channels = [int(text[index : index + 2], 16) / 255 for index in (0, 2, 4)]
    return tuple(1 - (1 - channel) * opacity for channel in channels)  # type: ignore[return-value]


def add_page_numbers(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        import fitz
    except ImportError:
        from app.processors.pypdf_fallbacks import page_numbers

        return page_numbers(input_paths, options, workspace)

    document = _document(input_paths[0])
    position = str(options.get("position", "bottom"))
    align = str(options.get("align", "center"))
    start = int(options.get("start", 1))
    size = float(options.get("font_size", 11))
    template = str(options.get("format", "Page {n}"))
    font = "helv"

    for index, page in enumerate(document):
        text = template.replace("{n}", str(start + index)).replace("{total}", str(len(document)))
        width = float(fitz.get_text_length(text, fontname=font, fontsize=size))
        margin = 28
        if align == "left":
            x = margin
        elif align == "right":
            x = max(margin, page.rect.width - width - margin)
        else:
            x = max(margin, (page.rect.width - width) / 2)
        y = margin + size if position == "top" else page.rect.height - margin
        page.insert_text((x, y), text, fontname=font, fontsize=size, color=(0, 0, 0))

    target = workspace.outputs / "numbered.pdf"
    document.save(str(target), garbage=4, deflate=True)
    document.close()
    return Output.single(target, "numbered.pdf", "application/pdf")


def watermark_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        import fitz
    except ImportError:
        if str(options.get("mode", "text")).lower() == "image":
            raise ValueError("Image watermarks need Pillow/PyMuPDF on this server.")
        from app.processors.pypdf_fallbacks import watermark_text

        return watermark_text(input_paths, options, workspace)

    document = _document(input_paths[0])
    mode = str(options.get("mode", "text")).lower()
    opacity = max(0.05, min(1.0, float(options.get("opacity", 0.25))))
    position = str(options.get("position", "center")).lower()
    angle = int(options.get("rotation", 0))
    size = float(options.get("font_size", 48))

    for page in document:
        rect = page.rect
        if mode == "text":
            text = str(options.get("text", "CONFIDENTIAL"))
            text_width = float(fitz.get_text_length(text, fontname="helv", fontsize=size))
            if position == "top-left":
                point = (20, size + 15)
            elif position == "bottom-right":
                point = (max(20, rect.width - text_width - 20), rect.height - 20)
            else:
                point = (max(20, (rect.width - text_width) / 2), rect.height / 2)
            morph = (fitz.Matrix(angle), fitz.Point(point[0], point[1])) if angle else None
            page.insert_text(
                point,
                text,
                fontname="helv",
                fontsize=size,
                color=_color(options.get("color", "#E63946"), opacity),
                morph=morph,
            )
        else:
            image_paths = [path for path in input_paths[1:] if path.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}]
            if not image_paths:
                raise ValueError("Upload a PNG or JPG image to use as a watermark.")
            scale = max(0.05, min(1.0, float(options.get("scale", 0.35))))
            width = rect.width * scale
            height = width / 3
            if position == "top-left":
                target_rect = fitz.Rect(10, 10, 10 + width, 10 + height)
            elif position == "bottom-right":
                target_rect = fitz.Rect(rect.width - width - 10, rect.height - height - 10, rect.width - 10, rect.height - 10)
            else:
                cx, cy = rect.width / 2, rect.height / 2
                target_rect = fitz.Rect(cx - width / 2, cy - height / 2, cx + width / 2, cy + height / 2)
            page.insert_image(target_rect, filename=str(image_paths[0]), overlay=True, keep_proportion=True)

    target = workspace.outputs / "watermarked.pdf"
    document.save(str(target), garbage=4, deflate=True)
    document.close()
    return Output.single(target, "watermarked.pdf", "application/pdf")


def crop_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        import fitz
    except ImportError:
        from app.processors.pypdf_fallbacks import crop

        return crop(input_paths, options, workspace)

    document = _document(input_paths[0])
    total = len(document)
    selected = set(parse_pages(options.get("pages"), total, default_all=True))
    left = max(0.0, float(options.get("left", 0)))
    right = max(0.0, float(options.get("right", 0)))
    top = max(0.0, float(options.get("top", 0)))
    bottom = max(0.0, float(options.get("bottom", 0)))

    for index, page in enumerate(document, start=1):
        if index not in selected:
            continue
        rect = page.rect
        page.set_cropbox(
            fitz.Rect(rect.x0 + left, rect.y0 + top, rect.x1 - right, rect.y1 - bottom)
        )

    target = workspace.outputs / "cropped.pdf"
    document.save(str(target), garbage=4, deflate=True)
    document.close()
    return Output.single(target, "cropped.pdf", "application/pdf")


def _parse_rotations(options: dict) -> dict[int, int]:
    rotations = options.get("rotations")
    if isinstance(rotations, str):
        try:
            rotations = json.loads(rotations)
        except json.JSONDecodeError as exc:
            raise ValueError("The rotation data is invalid.") from exc
    if not isinstance(rotations, dict):
        return {}
    parsed: dict[int, int] = {}
    for key, value in rotations.items():
        try:
            page = int(key)
            degrees = int(value) % 360
        except (TypeError, ValueError) as exc:
            raise ValueError("Invalid page rotation.") from exc
        if page < 1:
            raise ValueError("Invalid page rotation.")
        parsed[page] = degrees
    return parsed


def _rotate_input_pypdf(source: Path, rotations: dict[int, int], workspace: Workspace) -> Path:
    from pypdf import PdfWriter

    writer = PdfWriter(clone_from=str(source))
    for number, target in rotations.items():
        if number > len(writer.pages):
            continue
        current = int(writer.pages[number - 1].get("/Rotate", 0)) % 360
        delta = (target - current) % 360
        if delta:
            writer.pages[number - 1].rotate(delta)
    target = workspace.processing / "rotation-input.pdf"
    with target.open("wb") as handle:
        writer.write(handle)
    return target


def edit_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    rotations = _parse_rotations(options)

    try:
        import fitz
    except ImportError:
        from app.processors.pypdf_fallbacks import annotations

        source = input_paths[0]
        if rotations:
            source = _rotate_input_pypdf(source, rotations, workspace)
        return annotations([source, *input_paths[1:]], options, workspace)

    document = _document(input_paths[0])
    operations = options.get("operations")
    if isinstance(operations, str):
        try:
            operations = json.loads(operations)
        except json.JSONDecodeError as exc:
            raise ValueError("The annotation data is invalid.") from exc
    if not isinstance(operations, list):
        raise ValueError("The annotation data is invalid.")
    if not operations and not rotations:
        raise ValueError("Add an annotation or rotate a page before processing.")

    for number, degrees in rotations.items():
        if number > len(document):
            raise ValueError(f"Page {number} does not exist in this document.")
        document[number - 1].set_rotation(degrees)

    images = [path for path in input_paths[1:] if path.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}]

    for operation in operations:
        if not isinstance(operation, dict):
            continue
        kind = str(operation.get("type", ""))
        page_number = int(operation.get("page", 1))
        if page_number < 1 or page_number > len(document):
            raise ValueError("An annotation points to a page that does not exist.")
        page = document[page_number - 1]

        if kind == "text":
            page.insert_text(
                (float(operation.get("x", 20)), float(operation.get("y", 30))),
                str(operation.get("text", "")),
                fontname="helv",
                fontsize=float(operation.get("size", 12)),
                color=_color(operation.get("color", "#242424")),
            )
        elif kind == "rect":
            page.draw_rect(
                fitz.Rect(
                    float(operation.get("x", 20)),
                    float(operation.get("y", 20)),
                    float(operation.get("x2", 120)),
                    float(operation.get("y2", 60)),
                ),
                color=_color(operation.get("color", "#E63946")),
                width=float(operation.get("width", 1.5)),
            )
        elif kind == "line":
            page.draw_line(
                (float(operation.get("x", 20)), float(operation.get("y", 20))),
                (float(operation.get("x2", 120)), float(operation.get("y2", 60))),
                color=_color(operation.get("color", "#E63946")),
                width=float(operation.get("width", 2)),
            )
        elif kind == "highlight":
            quads = page.search_for(str(operation.get("text", "")))
            if not quads:
                raise ValueError("Highlight text was not found on the selected page.")
            page.add_highlight_annot(quads)
        elif kind == "freehand":
            points = operation.get("points", [])
            coordinates = [
                fitz.Point(float(item.get("x", 0)), float(item.get("y", 0)))
                for item in points
                if isinstance(item, dict)
            ]
            if len(coordinates) >= 2:
                page.draw_polyline(coordinates, color=_color(operation.get("color", "#E63946")), width=2)
        elif kind == "annotation":
            page.add_freetext_annot(
                fitz.Rect(
                    float(operation.get("x", 20)),
                    float(operation.get("y", 20)),
                    float(operation.get("x2", 220)),
                    float(operation.get("y2", 80)),
                ),
                str(operation.get("text", "")),
                fontsize=float(operation.get("size", 12)),
                text_color=_color(operation.get("color", "#242424")),
            )
        elif kind in {"textbox", "note"}:
            page.add_freetext_annot(
                fitz.Rect(
                    float(operation.get("x", 20)),
                    float(operation.get("y", 20)),
                    float(operation.get("x2", 220)),
                    float(operation.get("y2", 80)),
                ),
                str(operation.get("text", "")),
                fontsize=float(operation.get("size", 12)),
                text_color=_color(operation.get("color", "#242424")),
            )
        elif kind == "highlight-box":
            page.draw_rect(
                fitz.Rect(
                    float(operation.get("x", 20)),
                    float(operation.get("y", 20)),
                    float(operation.get("x2", 120)),
                    float(operation.get("y2", 40)),
                ),
                color=None,
                fill=(1, 0.878, 0.392),
                overlay=True,
                fill_opacity=0.45,
            )
        elif kind == "circle":
            x1, y1 = float(operation.get("x", 20)), float(operation.get("y", 20))
            x2, y2 = float(operation.get("x2", 120)), float(operation.get("y2", 80))
            page.draw_circle(
                fitz.Point((x1 + x2) / 2, (y1 + y2) / 2),
                max(2.0, abs(x2 - x1) / 2),
                color=_color(operation.get("color", "#E63946")),
                width=float(operation.get("width", 2)),
            )
        elif kind == "arrow":
            x1, y1 = float(operation.get("x", 20)), float(operation.get("y", 20))
            x2, y2 = float(operation.get("x2", 120)), float(operation.get("y2", 60))
            colour = _color(operation.get("color", "#E63946"))
            thickness = float(operation.get("width", 2))
            page.draw_line((x1, y1), (x2, y2), color=colour, width=thickness)
            import math

            angle = math.atan2(y2 - y1, x2 - x1)
            head = 10 + thickness * 2
            page.draw_polyline(
                [
                    fitz.Point(x2 - head * math.cos(angle - 0.5), y2 - head * math.sin(angle - 0.5)),
                    fitz.Point(x2, y2),
                    fitz.Point(x2 - head * math.cos(angle + 0.5), y2 - head * math.sin(angle + 0.5)),
                ],
                color=colour,
                width=thickness,
            )
        elif kind == "image":
            index = int(operation.get("image", 0))
            if index >= len(images):
                raise ValueError("Upload an image before inserting it.")
            page.insert_image(
                fitz.Rect(
                    float(operation.get("x", 20)),
                    float(operation.get("y", 20)),
                    float(operation.get("x2", 220)),
                    float(operation.get("y2", 120)),
                ),
                filename=str(images[index]),
                keep_proportion=True,
            )
        else:
            raise ValueError("Unsupported annotation type.")

    target = workspace.outputs / "edited.pdf"
    document.save(str(target), garbage=4, deflate=True)
    document.close()
    return Output.single(target, "edited.pdf", "application/pdf")


def pdf_forms(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        import fitz
    except ImportError:
        from app.processors.pypdf_fallbacks import forms

        return forms(input_paths, options, workspace)

    document = _document(input_paths[0])
    fields = options.get("fields")
    if isinstance(fields, str):
        try:
            fields = json.loads(fields)
        except json.JSONDecodeError as exc:
            raise ValueError("The form values are invalid.") from exc
    if not isinstance(fields, dict):
        fields = {}

    changed = 0
    for page in document:
        for widget in page.widgets():
            name = widget.field_name
            if name in fields:
                widget.field_value = str(fields[name])
                widget.update()
                changed += 1

    target = workspace.outputs / "filled-form.pdf"
    document.save(str(target), garbage=4, deflate=True)
    document.close()
    if changed == 0 and not fields:
        # No values supplied: still a valid copy, but tell the UI via the file name.
        target = workspace.outputs / "form-copy.pdf"
        (workspace.outputs / "filled-form.pdf").replace(target)
    return Output.single(target, target.name, "application/pdf")


def sign_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        import fitz
    except ImportError:
        if str(options.get("mode", "typed")).lower() == "image":
            raise ValueError("Image signatures need Pillow/PyMuPDF on this server.")
        from app.processors.pypdf_fallbacks import signature

        return signature(input_paths, options, workspace)

    document = _document(input_paths[0])
    page_number = int(options.get("page", len(document)))
    if page_number < 1 or page_number > len(document):
        raise ValueError("Choose a page that exists in the document.")
    page = document[page_number - 1]
    x, y = float(options.get("x", 60)), float(options.get("y", page.rect.height - 80))
    width, height = float(options.get("width", 180)), float(options.get("height", 60))
    rect = fitz.Rect(x, y, x + width, y + height)

    mode = str(options.get("mode", "draw")).lower()
    images = [path for path in input_paths[1:] if path.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}]
    if mode == "image":
        if not images:
            raise ValueError("Upload a signature image first.")
        page.insert_image(rect, filename=str(images[0]), keep_proportion=True)
    else:
        page.insert_text(
            (x + 5, y + height / 2),
            str(options.get("text", "")),
            fontname="helv" if mode == "typed" else "zapfdb",
            fontsize=float(options.get("size", 22)),
            color=(0.05, 0.15, 0.45),
        )

    target = workspace.outputs / "signed.pdf"
    document.save(str(target), garbage=4, deflate=True)
    document.close()
    return Output.single(target, "signed.pdf", "application/pdf")
