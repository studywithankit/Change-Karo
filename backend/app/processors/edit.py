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


_FONT_MAP = {
    ("helv", False, False): "helv",
    ("helv", True, False): "hebo",
    ("helv", False, True): "heit",
    ("helv", True, True): "hebi",
    ("tiro", False, False): "tiro",
    ("tiro", True, False): "tibo",
    ("tiro", False, True): "tiit",
    ("tiro", True, True): "tibi",
    ("cour", False, False): "cour",
    ("cour", True, False): "cobo",
    ("cour", False, True): "coit",
    ("cour", True, True): "cobi",
}


def _resolve_pages(total: int, page_mode: str, custom_pages: str) -> list[int]:
    """Return 0-based page indices for the requested page selection."""
    mode = (page_mode or "all").strip().lower()
    if mode == "all":
        return list(range(total))
    if mode == "first":
        return [0] if total > 0 else []
    if mode == "last":
        return [total - 1] if total > 0 else []
    if mode == "odd":
        return [i for i in range(total) if (i + 1) % 2 == 1]
    if mode == "even":
        return [i for i in range(total) if (i + 1) % 2 == 0]
    if mode == "custom":
        raw = (custom_pages or "").strip()
        if not raw:
            raise ValueError("Enter a custom page range (e.g. 1-3, 5).")
        selected: set[int] = set()
        for part in raw.split(","):
            token = part.strip()
            if not token:
                raise ValueError(f"Invalid page range: '{raw}'.")
            if "-" in token:
                bounds = token.split("-")
                if len(bounds) != 2 or not bounds[0].strip().isdigit() or not bounds[1].strip().isdigit():
                    raise ValueError(f"Invalid page range: '{token}'.")
                start, end = int(bounds[0].strip()), int(bounds[1].strip())
                if start < 1 or end < start or end > total:
                    raise ValueError(f"Page range '{token}' is out of bounds (1-{total}).")
                selected.update(range(start - 1, end))
            else:
                if not token.isdigit():
                    raise ValueError(f"Invalid page number: '{token}'.")
                num = int(token)
                if num < 1 or num > total:
                    raise ValueError(f"Page {num} is out of bounds (1-{total}).")
                selected.add(num - 1)
        return sorted(selected)
    raise ValueError(f"Unsupported page selection mode: '{page_mode}'.")


def _anchor_center(rect, position: str, elem_w: float, elem_h: float, custom_x: float, custom_y: float, offset_x: float, offset_y: float) -> tuple[float, float]:
    """Compute the (cx, cy) center point on a page rect for a given position."""
    margin = 24.0
    pos = (position or "center").strip().lower()
    if pos == "custom":
        cx = rect.x0 + rect.width * (max(0.0, min(100.0, custom_x)) / 100.0)
        cy = rect.y0 + rect.height * (max(0.0, min(100.0, custom_y)) / 100.0)
        return cx + offset_x, cy + offset_y

    if "left" in pos:
        cx = rect.x0 + margin + elem_w / 2.0
    elif "right" in pos:
        cx = rect.x1 - margin - elem_w / 2.0
    else:
        cx = rect.x0 + rect.width / 2.0

    if "top" in pos:
        cy = rect.y0 + margin + elem_h / 2.0
    elif "bottom" in pos:
        cy = rect.y1 - margin - elem_h / 2.0
    else:
        cy = rect.y0 + rect.height / 2.0

    return cx + offset_x, cy + offset_y


def _styled_watermark(document, options, indices):
    from math import ceil, cos, radians, sin
    from app.processors.editor_fonts import prepare, face_key, number

    op = {**options, "type": "text", "lineHeight": 1, "size": options.get("font_size", 48)}
    if not str(op.get("text", "")).strip():
        raise ValueError("Watermark text cannot be empty.")
    size = number(op, "size", 48, 6, 240)
    angle = radians(number(op, "rotation", 0, -360, 360))
    face = prepare([op])[face_key(op)]
    width = max(1, face.shape(op["text"], size, 0)[1])
    dx = (cos(angle) * width - sin(angle) * size) / 2
    dy = (sin(angle) * width + cos(angle) * size) / 2
    op.update(width=width, height=size, lines=op["text"].split("\n"), opacity=options.get("opacity", .25),
              color=options.get("color", "#E63946"))
    for index in indices:
        page = document[index]
        rect = page.rect
        if options.get("repeat"):
            sx = max(40, width + number(op, "spacing_x", 120, 20, 10000))
            sy = max(40, size + number(op, "spacing_y", 120, 20, 10000))
            cols, rows = ceil(rect.width / sx), ceil(rect.height / sy)
            if cols * rows > 10000:
                raise ValueError("Invalid text formatting (too many watermarks).")
            centers = (((i + .5)*sx, (j + .5)*sy) for i in range(cols) for j in range(rows))
        else:
            centers = [_anchor_center(rect, str(options.get("position", "center")), width, size,
                                      number(op, "custom_x", 50, 0, 100), number(op, "custom_y", 50, 0, 100),
                                      number(op, "offset_x", 0, -10000, 10000), number(op, "offset_y", 0, -10000, 10000))]
        for x, y in centers:
            face.draw(page, {**op, "x": x-dx, "y": y-dy})
    face.finalize(document)


def watermark_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        import fitz
    except ImportError:
        if str(options.get("mode", "text")).lower() == "image":
            raise ValueError("Image watermarks need Pillow/PyMuPDF on this server.")
        from app.processors.pypdf_fallbacks import watermark_text

        return watermark_text(input_paths, options, workspace)

    document = _document(input_paths[0])
    try:
        total_pages = len(document)
        if total_pages == 0:
            raise ValueError("The PDF has no pages.")

        mode = str(options.get("mode", "text")).strip().lower()
        opacity = max(0.0, min(1.0, float(options.get("opacity", 0.25))))
        position = str(options.get("position", "center")).strip().lower()
        angle = max(-360.0, min(360.0, float(options.get("rotation", 0))))
        custom_x = float(options.get("custom_x", 50))
        custom_y = float(options.get("custom_y", 50))
        offset_x = float(options.get("offset_x", 0))
        offset_y = float(options.get("offset_y", 0))
        repeat = bool(options.get("repeat", False))
        spacing_x = max(20.0, float(options.get("spacing_x", 120)))
        spacing_y = max(20.0, float(options.get("spacing_y", 120)))
        page_mode = str(options.get("page_mode", "all"))
        custom_pages = str(options.get("pages", ""))

        target_indices = _resolve_pages(total_pages, page_mode, custom_pages)

        if mode == "text" and "fontId" in options:
            _styled_watermark(document, options, target_indices)
        elif mode == "text":
            text = str(options.get("text", "CONFIDENTIAL"))
            if not text.strip():
                raise ValueError("Watermark text cannot be empty.")
            size = max(6.0, min(240.0, float(options.get("font_size", 48))))
            family = str(options.get("font_family", "helv")).strip().lower()
            if family not in {"helv", "tiro", "cour"}:
                raise ValueError("Font unavailable. Choose a listed font.")
            bold = bool(options.get("bold", False))
            italic = bool(options.get("italic", False))
            fontname = _FONT_MAP.get((family, bold, italic), "helv")
            color = _color(options.get("color", "#E63946"), 1.0)
            text_w = float(fitz.get_text_length(text, fontname=fontname, fontsize=size))
            text_h = size

            for idx in target_indices:
                if opacity <= 0.0:
                    continue
                page = document[idx]
                rect = page.rect
                if repeat:
                    step_x = max(40.0, text_w + spacing_x)
                    step_y = max(40.0, text_h + spacing_y)
                    y = rect.y0 + step_y / 2.0
                    while y < rect.y1 + step_y / 2.0:
                        x = rect.x0 + step_x / 2.0
                        while x < rect.x1 + step_x / 2.0:
                            origin = fitz.Point(x - text_w / 2.0, y + text_h * 0.35)
                            morph = (fitz.Point(x, y), fitz.Matrix(angle)) if angle else None
                            page.insert_text(
                                origin,
                                text,
                                fontname=fontname,
                                fontsize=size,
                                color=color,
                                fill_opacity=opacity,
                                morph=morph,
                            )
                            x += step_x
                        y += step_y
                else:
                    cx, cy = _anchor_center(rect, position, text_w, text_h, custom_x, custom_y, offset_x, offset_y)
                    origin = fitz.Point(cx - text_w / 2.0, cy + text_h * 0.35)
                    morph = (fitz.Point(cx, cy), fitz.Matrix(angle)) if angle else None
                    page.insert_text(
                        origin,
                        text,
                        fontname=fontname,
                        fontsize=size,
                        color=color,
                        fill_opacity=opacity,
                        morph=morph,
                    )
        elif mode == "image":
            image_paths = [path for path in input_paths[1:] if path.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}]
            if not image_paths:
                raise ValueError("Upload a PNG, JPG, or WEBP image to use as a watermark.")

            from PIL import Image

            with Image.open(image_paths[0]) as img:
                if img.width > 8000 or img.height > 8000:
                    raise ValueError("Watermark image dimensions are too large (max 8000x8000).")
                rgba = img.convert("RGBA")
                if opacity < 1.0:
                    alpha = rgba.getchannel("A").point(lambda a: int(a * opacity))
                    rgba.putalpha(alpha)
                if angle != 0:
                    rgba = rgba.rotate(-angle, expand=True, resample=Image.Resampling.BICUBIC)
                prepared_path = workspace.temp / "watermark_prepared.png"
                rgba.save(prepared_path, format="PNG")
                img_w, img_h = rgba.size

            scale = max(0.05, min(1.0, float(options.get("scale", 0.35))))
            aspect = img_h / max(1, img_w)

            for idx in target_indices:
                if opacity <= 0.0:
                    continue
                page = document[idx]
                rect = page.rect
                w = rect.width * scale
                h = w * aspect
                if repeat:
                    step_x = max(40.0, w + spacing_x)
                    step_y = max(40.0, h + spacing_y)
                    y = rect.y0 + step_y / 2.0
                    while y < rect.y1 + step_y / 2.0:
                        x = rect.x0 + step_x / 2.0
                        while x < rect.x1 + step_x / 2.0:
                            target_rect = fitz.Rect(x - w / 2.0, y - h / 2.0, x + w / 2.0, y + h / 2.0)
                            page.insert_image(target_rect, filename=str(prepared_path), overlay=True, keep_proportion=True)
                            x += step_x
                        y += step_y
                else:
                    cx, cy = _anchor_center(rect, position, w, h, custom_x, custom_y, offset_x, offset_y)
                    target_rect = fitz.Rect(cx - w / 2.0, cy - h / 2.0, cx + w / 2.0, cy + h / 2.0)
                    page.insert_image(target_rect, filename=str(prepared_path), overlay=True, keep_proportion=True)
        else:
            raise ValueError(f"Unsupported watermark mode: '{mode}'.")

        target = workspace.outputs / "watermarked.pdf"
        document.save(str(target), garbage=4, deflate=True)
        return Output.single(target, "watermarked.pdf", "application/pdf")
    finally:
        document.close()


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

    faces = {}
    if any(isinstance(op, dict) and "fontId" in op for op in operations):
        from app.processors.editor_fonts import prepare, face_key
        faces = prepare(operations)
    for operation in operations:
        if not isinstance(operation, dict):
            continue
        kind = str(operation.get("type", ""))
        page_number = int(operation.get("page", 1))
        if page_number < 1 or page_number > len(document):
            raise ValueError("An annotation points to a page that does not exist.")
        page = document[page_number - 1]

        if kind in {"text", "textbox"} and "fontId" in operation:
            faces[face_key(operation)].draw(page, operation)
        elif kind in {"text", "textbox"} and ("fontFamily" in operation or "fontWeight" in operation):
            raise ValueError("Font unavailable. Supply a registered font ID.")
        elif kind == "text":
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

    for face in faces.values():
        face.finalize(document)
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
    elif "fontId" in options:
        from app.processors.editor_fonts import prepare, face_key
        size = float(options.get("size", 22))
        op = {**options, "type": "text", "x": x+5, "y": y+(height-size)/2, "size": size,
              "width": width, "height": height, "lineHeight": 1, "color": "#0d2673"}
        face = prepare([op])[face_key(op)]
        face.draw(page, op)
        face.finalize(document)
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
