"""Merge PDF using pypdf."""

from __future__ import annotations

from pathlib import Path

from pypdf import PdfWriter

from app.core.storage import Workspace
from app.processors.base import Output
from app.processors.helpers import read_pdf, write_pdf


def merge_pdfs(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    if len(input_paths) < 2:
        raise ValueError("Select at least two PDF files to merge.")

    writer = PdfWriter()
    for path in input_paths:
        reader = read_pdf(path)
        for page in reader.pages:
            writer.add_page(page)

    output_path = write_pdf(writer, workspace.outputs, "merged.pdf")
    return Output.single(output_path, "merged.pdf", "application/pdf")
