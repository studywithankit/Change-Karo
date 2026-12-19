"""Small shared helpers for PDF processors."""

from __future__ import annotations

import re
import zipfile
from pathlib import Path

from pypdf import PdfReader, PdfWriter

PAGE_TOKEN_RE = re.compile(r"^\d+$")


def parse_pages(value: object, total: int, *, default_all: bool = True) -> list[int]:
    """Parse '1-3,5,8' into a de-duplicated list of 1-based page numbers."""
    if value is None or str(value).strip() == "":
        if default_all:
            return list(range(1, total + 1))
        raise ValueError("Enter at least one page number or range.")

    result: list[int] = []
    for raw_part in str(value).split(","):
        part = raw_part.strip()
        if not part:
            continue
        if "-" in part:
            left, right = part.split("-", 1)
            if not PAGE_TOKEN_RE.fullmatch(left.strip()) or not PAGE_TOKEN_RE.fullmatch(right.strip()):
                raise ValueError("Use page numbers like 1-3,5,8.")
            start, end = int(left), int(right)
            if start < 1 or end > total or start > end:
                raise ValueError(f"Page range {part} is outside this document (1-{total}).")
            result.extend(range(start, end + 1))
        else:
            if not PAGE_TOKEN_RE.fullmatch(part):
                raise ValueError("Use page numbers like 1-3,5,8.")
            number = int(part)
            if number < 1 or number > total:
                raise ValueError(f"Page {number} is outside this document (1-{total}).")
            result.append(number)

    if not result:
        raise ValueError("Enter at least one page number or range.")
    return list(dict.fromkeys(result))


def read_pdf(path: Path) -> PdfReader:
    reader = PdfReader(str(path))
    if reader.is_encrypted:
        raise ValueError("This PDF is password protected. Unlock it first.")
    return reader


def writer_for_pages(reader: PdfReader, page_numbers: list[int]) -> PdfWriter:
    writer = PdfWriter()
    for number in page_numbers:
        writer.add_page(reader.pages[number - 1])
    return writer


def write_pdf(writer: PdfWriter, directory: Path, name: str) -> Path:
    path = directory / name
    with path.open("wb") as handle:
        writer.write(handle)
    return path


def zip_outputs(files: list[tuple[Path, str]], directory: Path, name: str) -> Path:
    archive = directory / name
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as bundle:
        for path, display_name in files:
            bundle.write(path, arcname=display_name)
    return archive


def clean_name(value: object, fallback: str) -> str:
    text = re.sub(r"[^A-Za-z0-9._-]+", "_", str(value or "")).strip("._")
    return (text or fallback)[:100]
