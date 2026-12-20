"""Organize operations: split, remove, extract, reorder, rotate."""

from __future__ import annotations

from pathlib import Path

from pypdf import PdfWriter

from app.core.storage import Workspace
from app.processors.base import Output, OutputFile
from app.processors.helpers import (
    clean_name,
    parse_pages,
    read_pdf,
    write_pdf,
    writer_for_pages,
    zip_outputs,
)


def split_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    reader = read_pdf(input_paths[0])
    total = len(reader.pages)
    mode = str(options.get("mode", "individual")).lower()
    prefix = str(options.get("prefix", "")).strip() or "part"
    prefix = "".join(c if c.isalnum() or c in "-_" else "_" for c in prefix).strip("_") or "part"

    groups: list[list[int]] = []
    if mode == "individual":
        groups = [[number] for number in range(1, total + 1)]
    elif mode == "ranges":
        raw = str(options.get("pages", ""))
        for chunk in raw.split(";"):
            if chunk.strip():
                groups.append(parse_pages(chunk, total, default_all=False))
        if not groups:
            raise ValueError("Enter one or more page ranges separated by semicolons.")
    elif mode == "extract":
        selected = parse_pages(options.get("pages"), total, default_all=False)
        if not selected:
            raise ValueError("Select at least one page to extract.")
        groups = [selected]
    elif mode == "interval":
        try:
            step = int(options.get("interval", 5))
        except (TypeError, ValueError):
            raise ValueError("Interval must be a positive whole number.")
        if step < 1:
            raise ValueError("Interval must be at least 1.")
        groups = [list(range(start, min(start + step, total + 1))) for start in range(1, total + 1, step)]
    elif mode == "at":
        cuts = parse_pages(options.get("pages"), total, default_all=False)
        bounds = [1, *cuts, total + 1]
        groups = [
            list(range(bounds[index], bounds[index + 1]))
            for index in range(len(bounds) - 1)
            if bounds[index] < bounds[index + 1]
        ]
    else:
        raise ValueError("Choose a valid split mode.")

    pad = max(3, len(str(len(groups))))
    produced: list[OutputFile] = []
    for index, group in enumerate(groups, start=1):
        name = f"{prefix}_page_{index:0{pad}d}.pdf" if mode == "individual" else f"{prefix}_part_{index}.pdf"
        path = write_pdf(writer_for_pages(reader, group), workspace.outputs, name)
        produced.append(OutputFile(path, name, "application/pdf"))

    if len(produced) == 1:
        return Output.single(produced[0].path, produced[0].name, produced[0].content_type)

    archive = zip_outputs(
        [(item.path, item.name) for item in produced], workspace.outputs, f"{prefix}-split.zip"
    )
    return Output.single(archive, f"{prefix}-split.zip", "application/zip")


def remove_pages(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    reader = read_pdf(input_paths[0])
    total = len(reader.pages)
    unwanted = set(parse_pages(options.get("pages"), total, default_all=False))
    keep = [number for number in range(1, total + 1) if number not in unwanted]
    if not keep:
        raise ValueError("You cannot remove every page.")
    path = write_pdf(writer_for_pages(reader, keep), workspace.outputs, "pages-removed.pdf")
    return Output.single(path, "pages-removed.pdf", "application/pdf")


def extract_pages(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    reader = read_pdf(input_paths[0])
    total = len(reader.pages)
    selected = parse_pages(options.get("pages"), total, default_all=False)
    path = write_pdf(writer_for_pages(reader, selected), workspace.outputs, "extracted-pages.pdf")
    return Output.single(path, "extracted-pages.pdf", "application/pdf")


def organize_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    reader = read_pdf(input_paths[0])
    total = len(reader.pages)
    order = list(range(1, total + 1))

    duplicate = parse_pages(options.get("duplicate"), total, default_all=False) if options.get("duplicate") else []
    for number in sorted(duplicate, reverse=True):
        position = order.index(number)
        order.insert(position + 1, number)

    if options.get("delete"):
        delete = set(parse_pages(options.get("delete"), total, default_all=False))
        order = [number for number in order if number not in delete]

    if options.get("order"):
        requested = parse_pages(options.get("order"), total, default_all=False)
        if sorted(requested) != sorted(order):
            raise ValueError("The order must list each remaining page exactly once.")
        order = requested

    if not order:
        raise ValueError("No pages remain after organizing.")

    writer = writer_for_pages(reader, order)
    if options.get("rotate"):
        for entry in str(options["rotate"]).split(","):
            if ":" not in entry:
                continue
            page_value, angle_value = entry.split(":", 1)
            page = int(page_value.strip())
            angle = int(angle_value.strip())
            if angle not in (90, 180, 270) or page < 1 or page > len(writer.pages):
                raise ValueError("Use rotations like 2:90,3:180 with an angle of 90, 180 or 270.")
            writer.pages[page - 1].rotate(angle)

    path = write_pdf(writer, workspace.outputs, "organized.pdf")
    return Output.single(path, "organized.pdf", "application/pdf")


def rotate_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    reader = read_pdf(input_paths[0])
    total = len(reader.pages)
    angle = int(options.get("angle", 90))
    if angle not in (90, 180, 270):
        raise ValueError("Choose 90, 180 or 270 degrees.")
    selected = parse_pages(options.get("pages"), total, default_all=True)

    writer = PdfWriter()
    for number in range(1, total + 1):
        page = reader.pages[number - 1]
        if number in selected:
            page.rotate(angle)
        writer.add_page(page)

    path = write_pdf(writer, workspace.outputs, "rotated.pdf")
    return Output.single(path, "rotated.pdf", "application/pdf")
