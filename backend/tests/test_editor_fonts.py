from pathlib import Path
from types import SimpleNamespace

import pytest
import pymupdf as pdf

from app.processors.edit import edit_pdf, watermark_pdf, sign_pdf
from app.processors.editor_fonts import ROOT, registry, prepare, face_key
from app.processors.pypdf_fallbacks import annotations

HINDI = "नमस्ते भारत\nमेरा नाम अंकित है।\nयह एक परीक्षण दस्तावेज़ है।\nक्षेत्र\nप्रश्न\nकृपया"


def test_registry():
    assert len(registry()) >= 40
    assert len({entry["name"] for entry in registry().values()}) == len(registry())
    for item in registry().values():
        assert "400" in item["faces"]
        assert (ROOT / item["id"] / item["license"]).stat().st_size > 1000


@pytest.mark.parametrize("font_id,variant", [
    (item["id"], variant) for item in registry().values() for variant in item["faces"]
])
def test_face(font_id, variant):
    item = registry()[font_id]
    path = ROOT / font_id / item["faces"][variant]
    assert path.is_file()
    if item.get("browserFormat") != "ttf":
        assert path.with_suffix(".woff2").read_bytes().startswith(b"wOF2")
    op = dict(type="text", fontId=font_id, fontFamily=item["name"], text=item["sample"],
              size=24, width=460, bold=variant.startswith("700"), italic=variant.endswith("i"), x=20, y=20)
    with pdf.open() as doc:
        page = doc.new_page(width=500, height=100)
        face = prepare([op])[face_key(op)]
        face.draw(page, op)
        face.finalize(doc)
        with pdf.open(stream=doc.tobytes()) as saved:
            assert saved.extract_font(saved[0].get_fonts()[0][0])[3]
            assert min(saved[0].get_pixmap().samples) < 120
            text = saved[0].get_text()
            assert "\ufffd" not in text
            if item["category"] == "indic":
                assert item["sample"] in text


@pytest.fixture
def source(tmp_path: Path):
    with pdf.open() as d:
        d.new_page().insert_text((20, 20), "Original")
        d.new_page()
        d.save(tmp_path / "input.pdf")
    return [tmp_path / "input.pdf"], SimpleNamespace(outputs=tmp_path)


def test_render_edit(source):
    paths, ws = source
    ops = [
        dict(type="text", page=1, x=35, y=40, fontId="inter", text="Heading", size=28,
             bold=True, italic=True, color="#991122", background="#fff1ee", underline=True, opacity=.75),
        dict(type="textbox", page=1, x=30, y=110, fontId="notosansdevanagari", text=HINDI,
             size=22, lineHeight=1.6, align="center", width=510),
        dict(type="text", page=1, x=25, y=410, fontId="notosansbengali", text="নমস্কার", size=22),
        dict(type="text", page=2, x=500, y=20, width=330, align="right", text="Near edge",
             fontId="liberationserif", size=20, strike=True, letterSpacing=.5),
        dict(type="text", page=2, x=40, y=150, fontId="inter", text="Second", bold=True, italic=True, rotation=15),
        dict(type="text", page=1, x=20, y=520, text="Legacy"),
    ]
    out = edit_pdf(paths, {"operations": ops, "rotations": {"2": 90}}, ws)
    with pdf.open(out.primary.path) as d:
        assert len(d) == 2 and d[1].rotation == 90
        text = d[0].get_text()
        assert all(t in text for t in ("Original", "Heading", HINDI, "নমস্কার", "Legacy"))
        assert "Near edge" in d[1].get_text() and "Second" in d[1].get_text()
        rect = d[1].search_for("Near edge")[0] * d[1].rotation_matrix
        assert abs(rect.x1 - 830) < 3 and 15 < rect.y0 < 30
        assert any("BoldItalic" in row[3] for row in d[0].get_fonts())
        assert d[0].get_pixmap().pixel(36, 41)[1] < 255
        assert len({r[0] for page in d for r in page.get_fonts() if "Inter" in r[3]}) == 1


def test_wrapping_without_browser_breaks(source):
    paths, ws = source
    op = dict(type="textbox", text="Hello world", fontId="inter", width=61, size=18, x=40, y=100)
    out = edit_pdf(paths, {"operations": [op]}, ws)
    with pdf.open(out.primary.path) as d:
        assert "Hello\nworld" in d[0].get_text()


def test_styled_watermark_and_signature(source):
    paths, ws = source
    out = watermark_pdf(paths, dict(text="DRAFT", fontId="inter", bold=True, italic=True,
                                    font_size=24, rotation=-30, repeat=True, opacity=.4), ws)
    with pdf.open(out.primary.path) as d:
        for page in d:
            assert page.get_text().count("DRAFT") > 2
            assert any("BoldItalic" in r[3] for r in page.get_fonts())
    out = sign_pdf(paths, dict(text="Ankit", mode="typed", fontId="allura", page=1), ws)
    with pdf.open(out.primary.path) as d:
        assert "Ankit" in d[0].get_text()
        assert any("Allura" in r[3] for r in d[0].get_fonts())


@pytest.mark.parametrize("patch", [
    {"fontId": "../etc"}, {"fontId": "https://example.org"}, {"fontId": "missing"},
    {"fontWeight": 900}, {"size": float("nan")}, {"size": 5000}, {"italic": "false"},
    {"color": "red"}, {"fontId": "anton", "bold": True}, {"text": "नमस्ते"},
    {"align": "sideways"}, {"lines": ["different"]}, {"fontFamily": "fake"},
])
def test_no_substitution(source, patch):
    paths, ws = source
    op = dict(type="text", fontId="inter", text="Hi")
    op.update(patch)
    with pytest.raises(ValueError):
        edit_pdf(paths, {"operations": [op]}, ws)
    with pytest.raises(ValueError, match="PyMuPDF"):
        annotations(paths, {"operations": [op]}, ws)
