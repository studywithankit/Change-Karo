"""Pure-pypdf implementations used when optional engines are unavailable.

These keep core editing operations functional without PyMuPDF/Pillow. Text
content is added as standard PDF annotations, which are visible in PDF viewers
but are not flattened into page content.
"""

from __future__ import annotations

import json
import re
import struct
import zlib
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from pypdf.annotations import FreeText, Line, PolyLine, Rectangle, Text
from pypdf.generic import (
    ArrayObject,
    DecodedStreamObject,
    DictionaryObject,
    EncodedStreamObject,
    NameObject,
    NumberObject,
    RectangleObject,
)

from app.core.storage import Workspace
from app.processors.base import Output
from app.processors.helpers import clean_name, parse_pages, write_pdf, writer_for_pages


def page_numbers(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    writer = PdfWriter(clone_from=str(input_paths[0]))
    position = str(options.get("position", "bottom"))
    align = str(options.get("align", "center"))
    start = int(options.get("start", 1))
    size = int(options.get("font_size", 11))
    template = str(options.get("format", "Page {n}"))

    for index, page in enumerate(writer.pages):
        text = template.replace("{n}", str(start + index)).replace("{total}", str(len(writer.pages)))
        width = size * 0.55 * len(text)
        height = size + 6
        margin = 28
        x = {
            "left": margin,
            "center": max(margin, (float(page.mediabox.width) - width) / 2),
            "right": max(margin, float(page.mediabox.width) - width - margin),
        }[align]
        y = (
            float(page.mediabox.height) - margin - height
            if position == "top"
            else margin
        )
        annotation = FreeText(
            text=text,
            rect=(x, y, x + width + 10, y + height),
            font_size=f"{size}pt",
            font_color="000000",
            border_color=None,
            background_color=None,
        )
        writer.add_annotation(page_number=index, annotation=annotation)

    return Output.single(write_pdf(writer, workspace.outputs, "numbered.pdf"), "numbered.pdf", "application/pdf")


def crop(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    writer = PdfWriter(clone_from=str(input_paths[0]))
    total = len(writer.pages)
    selected = set(parse_pages(options.get("pages"), total, default_all=True))
    left = max(0.0, float(options.get("left", 0)))
    right = max(0.0, float(options.get("right", 0)))
    top = max(0.0, float(options.get("top", 0)))
    bottom = max(0.0, float(options.get("bottom", 0)))

    for index, page in enumerate(writer.pages, start=1):
        if index not in selected:
            continue
        box = page.cropbox if page.cropbox else page.mediabox
        page.cropbox = RectangleObject(
            (
                float(box.left) + left,
                float(box.bottom) + bottom,
                float(box.right) - right,
                float(box.top) - top,
            )
        )
    return Output.single(write_pdf(writer, workspace.outputs, "cropped.pdf"), "cropped.pdf", "application/pdf")


def watermark_text(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    if any(key in options for key in ("fontId", "fontFamily", "font_family", "bold", "italic")):
        raise ValueError("Font unavailable. Formatted text requires PyMuPDF and HarfBuzz.")
    writer = PdfWriter(clone_from=str(input_paths[0]))
    text = str(options.get("text", "CONFIDENTIAL"))
    size = int(options.get("font_size", 48))
    position = str(options.get("position", "center"))
    colour = str(options.get("color", "#E63946")).lstrip("#")[:6]
    opacity = max(0.05, min(1.0, float(options.get("opacity", 0.25))))

    for index, page in enumerate(writer.pages):
        width = size * 0.55 * len(text)
        height = size + 8
        page_width, page_height = float(page.mediabox.width), float(page.mediabox.height)
        x, y = {
            "center": ((page_width - width) / 2, (page_height - height) / 2),
            "top-left": (20, page_height - height - 20),
            "bottom-right": (page_width - width - 20, 20),
        }.get(position, ((page_width - width) / 2, (page_height - height) / 2))
        annotation = FreeText(
            text=text,
            rect=(x, y, x + width + 10, y + height),
            font_size=f"{size}pt",
            font_color=colour,
            border_color=None,
            background_color=None,
        )
        annotation[NameObject("/CA")] = NumberObject(opacity)
        writer.add_annotation(page_number=index, annotation=annotation)

    return Output.single(write_pdf(writer, workspace.outputs, "watermarked.pdf"), "watermarked.pdf", "application/pdf")


def annotations(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    operations = options.get("operations")
    if isinstance(operations, str):
        operations = json.loads(operations)
    if not isinstance(operations, list) or not operations:
        raise ValueError("Add at least one annotation before processing.")

    writer = PdfWriter(clone_from=str(input_paths[0]))
    for operation in operations:
        if not isinstance(operation, dict):
            continue
        page_number = int(operation.get("page", 1)) - 1
        if page_number < 0 or page_number >= len(writer.pages):
            raise ValueError("An annotation points to a page that does not exist.")
        kind = str(operation.get("type", ""))
        colour = str(operation.get("color", "#E63946")).lstrip("#")[:6]
        x, y = float(operation.get("x", 20)), float(operation.get("y", 20))
        x2, y2 = float(operation.get("x2", x + 100)), float(operation.get("y2", y + 40))

        if kind in {"text", "textbox", "note"}:
            if any(key in operation for key in ("fontId", "fontFamily", "fontWeight", "bold", "italic", "lineHeight", "letterSpacing", "align", "background", "underline", "strike", "rotation", "opacity", "lines")):
                raise ValueError("Font unavailable. Formatted text requires PyMuPDF and HarfBuzz.")
            annotation = FreeText(
                text=str(operation.get("text", "")),
                rect=(x, y, x2, y2),
                font_size=f"{float(operation.get('size', 12)):g}pt",
                font_color=colour,
                border_color=None,
                background_color=None,
            )
        elif kind in {"line", "arrow"}:
            annotation = Line(p1=(x, y), p2=(x2, y2), rect=(min(x, x2), min(y, y2), max(x, x2), max(y, y2)))
        elif kind in {"rect", "highlight-box", "circle"}:
            annotation = Rectangle(rect=(x, y, x2, y2), border_color=colour)
        elif kind == "freehand":
            points = [
                (float(item.get("x", 0)), float(item.get("y", 0)))
                for item in operation.get("points", [])
                if isinstance(item, dict)
            ]
            if len(points) < 2:
                continue
            annotation = PolyLine(vertices=points)
        elif kind in {"annotation", "highlight"}:
            annotation = Text(rect=(x, y, x2, y2), text=str(operation.get("text", "")))
        else:
            raise ValueError("Unsupported annotation type.")
        writer.add_annotation(page_number=page_number, annotation=annotation)

    return Output.single(write_pdf(writer, workspace.outputs, "edited.pdf"), "edited.pdf", "application/pdf")


def forms(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    fields = options.get("fields")
    if isinstance(fields, str):
        fields = json.loads(fields)
    if not isinstance(fields, dict):
        raise ValueError("The form values are invalid.")

    writer = PdfWriter(clone_from=str(input_paths[0]))
    if not writer.get_fields():
        # The document has no form fields; return an unchanged copy rather than
        # crashing with a low-level AcroForm error.
        return Output.single(write_pdf(writer, workspace.outputs, "form-copy.pdf"), "form-copy.pdf", "application/pdf")
    for page in writer.pages:
        writer.update_page_form_field_values(page, fields, auto_regenerate=False)
    return Output.single(write_pdf(writer, workspace.outputs, "filled-form.pdf"), "filled-form.pdf", "application/pdf")


def signature(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    if any(key in options for key in ("fontId", "fontFamily", "font_family", "bold", "italic")):
        raise ValueError("Font unavailable. Formatted text requires PyMuPDF and HarfBuzz.")
    writer = PdfWriter(clone_from=str(input_paths[0]))
    page_number = int(options.get("page", len(writer.pages))) - 1
    if page_number < 0 or page_number >= len(writer.pages):
        raise ValueError("Choose a page that exists in the document.")
    x, y = float(options.get("x", 60)), float(options.get("y", 700))
    width, height = float(options.get("width", 180)), float(options.get("height", 60))
    annotation = FreeText(
        text=str(options.get("text", "")),
        rect=(x, y, x + width, y + height),
        font="Helvetica-Oblique",
        font_size=f"{float(options.get('size', 22)):g}pt",
        font_color="0D2666",
        border_color=None,
        background_color=None,
    )
    writer.add_annotation(page_number=page_number, annotation=annotation)
    return Output.single(write_pdf(writer, workspace.outputs, "signed.pdf"), "signed.pdf", "application/pdf")


def _png_dimensions(data: bytes) -> tuple[int, int, int, int] | None:
    if not data.startswith(b"\x89PNG\r\n\x1a\n") or len(data) < 33:
        return None
    width, height, depth, colour = struct.unpack(">IIBB", data[16:26])
    return width, height, depth, colour


def _jpeg_dimensions(data: bytes) -> tuple[int, int, int] | None:
    if not data.startswith(b"\xff\xd8"):
        return None
    index = 2
    while index + 9 < len(data):
        if data[index] != 0xFF:
            index += 1
            continue
        marker = data[index + 1]
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB):
            height, width = struct.unpack(">HH", data[index + 5 : index + 9])
            components = data[index + 9]
            return width, height, components
        if marker in (0xD8, 0xD9) or 0xD0 <= marker <= 0xD7:
            index += 2
            continue
        length = struct.unpack(">H", data[index + 2 : index + 4])[0]
        index += 2 + length
    return None


def images_to_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    writer = PdfWriter()
    margin = max(0, min(200, int(options.get("margin", 0))))
    page_size = str(options.get("page_size", "fit")).lower()
    orientation = str(options.get("orientation", "auto")).lower()

    for path in input_paths:
        data = path.read_bytes()
        jpeg = _jpeg_dimensions(data)
        png = _png_dimensions(data)
        if jpeg:
            width, height, components = jpeg
            colour = {1: "/DeviceGray", 3: "/DeviceRGB", 4: "/DeviceCMYK"}.get(components, "/DeviceRGB")
            image = EncodedStreamObject()
            image._data = data  # already-encoded JPEG bytes; set_data only accepts FlateDecode
            image[NameObject("/Filter")] = NameObject("/DCTDecode")
            colour_key = "/DeviceRGB"
        elif png:
            width, height, depth, colour_type = png
            if depth != 8 or colour_type not in (0, 2):
                raise ValueError(
                    "This PNG format needs Pillow. Use an 8-bit RGB or grayscale PNG instead."
                )
            idat = b""
            index = 8
            while index + 8 <= len(data):
                length = struct.unpack(">I", data[index : index + 4])[0]
                kind = data[index + 4 : index + 8]
                chunk = data[index + 8 : index + 8 + length]
                if kind == b"IDAT":
                    idat += chunk
                elif kind == b"IEND":
                    break
                index += 12 + length
            raw = zlib.decompress(idat)
            components = 1 if colour_type == 0 else 3
            image = EncodedStreamObject()
            image._data = zlib.compress(raw)  # FlateDecode with PNG predictors
            image[NameObject("/Filter")] = NameObject("/FlateDecode")
            image[NameObject("/DecodeParms")] = DictionaryObject(
                {
                    NameObject("/Predictor"): NumberObject(15),
                    NameObject("/Colors"): NumberObject(components),
                    NameObject("/BitsPerComponent"): NumberObject(8),
                    NameObject("/Columns"): NumberObject(width),
                }
            )
            image[NameObject("/ColorSpace")] = NameObject(
                "/DeviceGray" if colour_type == 0 else "/DeviceRGB"
            )
        else:
            raise ValueError("Only JPG and PNG images are supported.")

        if jpeg:
            image[NameObject("/ColorSpace")] = NameObject(colour_key)
        image[NameObject("/Type")] = NameObject("/XObject")
        image[NameObject("/Subtype")] = NameObject("/Image")
        image[NameObject("/Width")] = NumberObject(width)
        image[NameObject("/Height")] = NumberObject(height)
        image[NameObject("/BitsPerComponent")] = NumberObject(8)
        image_ref = writer._add_object(image)

        page_width, page_height = float(width), float(height)
        if page_size in {"a4", "letter"}:
            page_width, page_height = (595, 842) if page_size == "a4" else (612, 792)
        if orientation == "landscape" and page_width < page_height:
            page_width, page_height = page_height, page_width
        elif orientation == "portrait" and page_width > page_height:
            page_width, page_height = page_height, page_width

        page = writer.add_blank_page(width=page_width + 2 * margin, height=page_height + 2 * margin)
        resources = DictionaryObject(
            {NameObject("/XObject"): DictionaryObject({NameObject("/Im0"): image_ref})}
        )
        page[NameObject("/Resources")] = resources
        content = DecodedStreamObject()
        content.set_data(
            f"q {page_width} 0 0 {page_height} {margin} {margin} cm /Im0 Do Q\n".encode()
        )
        page[NameObject("/Contents")] = writer._add_object(content)

    return Output.single(write_pdf(writer, workspace.outputs, "images.pdf"), "images.pdf", "application/pdf")
