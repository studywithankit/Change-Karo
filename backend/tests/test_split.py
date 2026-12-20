from __future__ import annotations

import uuid
import zipfile
from pathlib import Path

import pytest
from pypdf import PdfReader, PdfWriter

from app.core.storage import create_workspace, delete_workspace
from app.processors.organize import split_pdf


def _make_pdf(path: Path, pages: int) -> Path:
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=595, height=842)
    with path.open("wb") as f:
        writer.write(f)
    return path


def test_split_extract_pages(tmp_path: Path) -> None:
    pdf_path = _make_pdf(tmp_path / "ten.pdf", 10)
    ws = create_workspace(uuid.uuid4().hex)
    try:
        out = split_pdf([pdf_path], {"mode": "extract", "pages": "2,4,6", "prefix": "doc"}, ws)
        out_path = out.files[0].path
        assert out_path.suffix == ".pdf"
        assert len(PdfReader(str(out_path)).pages) == 3
    finally:
        delete_workspace(ws.job_id)


def test_split_individual_pages(tmp_path: Path) -> None:
    pdf_path = _make_pdf(tmp_path / "ten.pdf", 10)
    ws = create_workspace(uuid.uuid4().hex)
    try:
        out = split_pdf([pdf_path], {"mode": "individual", "prefix": "doc"}, ws)
        out_path = out.files[0].path
        assert out_path.suffix == ".zip"
        with zipfile.ZipFile(out_path) as zf:
            assert len(zf.namelist()) == 10
    finally:
        delete_workspace(ws.job_id)


def test_split_ranges_and_interval(tmp_path: Path) -> None:
    pdf_path = _make_pdf(tmp_path / "twentythree.pdf", 23)
    ws = create_workspace(uuid.uuid4().hex)
    try:
        out_ranges = split_pdf([pdf_path], {"mode": "ranges", "pages": "1-5;6-10;11-23", "prefix": "r"}, ws)
        with zipfile.ZipFile(out_ranges.files[0].path) as zf:
            assert len(zf.namelist()) == 3

        out_int = split_pdf([pdf_path], {"mode": "interval", "interval": 5, "prefix": "i"}, ws)
        with zipfile.ZipFile(out_int.files[0].path) as zf:
            assert len(zf.namelist()) == 5
    finally:
        delete_workspace(ws.job_id)


def test_split_invalid_range_raises(tmp_path: Path) -> None:
    pdf_path = _make_pdf(tmp_path / "ten.pdf", 10)
    ws = create_workspace(uuid.uuid4().hex)
    try:
        with pytest.raises(ValueError):
            split_pdf([pdf_path], {"mode": "ranges", "pages": "1-30"}, ws)
    finally:
        delete_workspace(ws.job_id)
