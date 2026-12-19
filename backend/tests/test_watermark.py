from __future__ import annotations

from pathlib import Path

import pytest

fitz = pytest.importorskip("fitz")
from PIL import Image

from app.core.storage import create_workspace, delete_workspace
from app.processors.edit import watermark_pdf


def _make_pdf(path: Path, sizes: list[tuple[float, float]] | None = None, rotate: int = 0) -> Path:
    doc = fitz.open()
    for w, h in (sizes or [(595, 842)]):
        page = doc.new_page(width=w, height=h)
        page.insert_text((72, 72), "Sample PDF Content", fontsize=14)
        if rotate:
            page.set_rotation(rotate)
    doc.save(str(path))
    doc.close()
    return path


def _make_png(path: Path, size: tuple[int, int] = (200, 100), color=(255, 0, 0, 180)) -> Path:
    img = Image.new("RGBA", size, color)
    img.save(path, format="PNG")
    return path


def test_text_watermark_all_positions_and_rotation(tmp_path: Path) -> None:
    pdf_path = _make_pdf(tmp_path / "sample.pdf", [(595, 842), (842, 595)])
    ws = create_workspace("wmtest00000000000000000000000001")
    try:
        for pos in [
            "top-left", "top-center", "top-right",
            "middle-left", "center", "middle-right",
            "bottom-left", "bottom-center", "bottom-right",
            "custom",
        ]:
            out = watermark_pdf(
                [pdf_path],
                {
                    "mode": "text",
                    "text": "DRAFT",
                    "position": pos,
                    "custom_x": 30,
                    "custom_y": 70,
                    "opacity": 0.4,
                    "rotation": -45,
                    "font_size": 36,
                    "font_family": "helv",
                    "bold": True,
                    "italic": True,
                    "color": "#1D4ED8",
                },
                ws,
            )
            assert out.path.exists()
            doc = fitz.open(str(out.path))
            assert len(doc) == 2
            assert "DRAFT" in doc[0].get_text()
            assert "DRAFT" in doc[1].get_text()
            doc.close()
    finally:
        delete_workspace(ws.job_id)


def test_text_watermark_empty_raises(tmp_path: Path) -> None:
    pdf_path = _make_pdf(tmp_path / "sample.pdf")
    ws = create_workspace("wmtest00000000000000000000000002")
    try:
        with pytest.raises(ValueError, match="empty"):
            watermark_pdf([pdf_path], {"mode": "text", "text": "   "}, ws)
    finally:
        delete_workspace(ws.job_id)


def test_page_selection_and_invalid_ranges(tmp_path: Path) -> None:
    pdf_path = _make_pdf(tmp_path / "multi.pdf", [(595, 842)] * 4)
    ws = create_workspace("wmtest00000000000000000000000003")
    try:
        out = watermark_pdf(
            [pdf_path],
            {"mode": "text", "text": "ONLY_ODD", "page_mode": "odd"},
            ws,
        )
        doc = fitz.open(str(out.path))
        assert "ONLY_ODD" in doc[0].get_text()
        assert "ONLY_ODD" not in doc[1].get_text()
        assert "ONLY_ODD" in doc[2].get_text()
        assert "ONLY_ODD" not in doc[3].get_text()
        doc.close()

        out2 = watermark_pdf(
            [pdf_path],
            {"mode": "text", "text": "CUSTOM_P", "page_mode": "custom", "pages": "2-3"},
            ws,
        )
        doc2 = fitz.open(str(out2.path))
        assert "CUSTOM_P" not in doc2[0].get_text()
        assert "CUSTOM_P" in doc2[1].get_text()
        assert "CUSTOM_P" in doc2[2].get_text()
        assert "CUSTOM_P" not in doc2[3].get_text()
        doc2.close()

        with pytest.raises(ValueError, match="out of bounds"):
            watermark_pdf(
                [pdf_path],
                {"mode": "text", "text": "BAD", "page_mode": "custom", "pages": "1-9"},
                ws,
            )
    finally:
        delete_workspace(ws.job_id)


def test_image_watermark_and_repeat(tmp_path: Path) -> None:
    pdf_path = _make_pdf(tmp_path / "img_target.pdf", rotate=90)
    png_path = _make_png(tmp_path / "logo.png")
    ws = create_workspace("wmtest00000000000000000000000004")
    try:
        out = watermark_pdf(
            [pdf_path, png_path],
            {
                "mode": "image",
                "opacity": 0.5,
                "rotation": 30,
                "scale": 0.25,
                "repeat": True,
                "spacing_x": 150,
                "spacing_y": 150,
            },
            ws,
        )
        assert out.path.exists()
        doc = fitz.open(str(out.path))
        assert len(doc) == 1
        assert len(doc[0].get_images()) >= 1
        doc.close()
    finally:
        delete_workspace(ws.job_id)
