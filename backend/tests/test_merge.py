from pathlib import Path

from pypdf import PdfReader, PdfWriter

from app.core.storage import Workspace
from app.processors.merge import merge_pdfs


def make_pdf(path: Path, pages: int) -> None:
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=200, height=200)
    with path.open("wb") as handle:
        writer.write(handle)


def build_workspace(tmp_path: Path) -> Workspace:
    workspace = Workspace(
        job_id="0" * 32,
        uploads=tmp_path / "uploads",
        processing=tmp_path / "processing",
        outputs=tmp_path / "outputs",
        temp=tmp_path / "temp",
    )
    for path in workspace.paths():
        path.mkdir(parents=True, exist_ok=True)
    return workspace


def test_merge_combines_pages_in_order(tmp_path: Path) -> None:
    workspace = build_workspace(tmp_path)
    first = workspace.uploads / "first.pdf"
    second = workspace.uploads / "second.pdf"
    make_pdf(first, 2)
    make_pdf(second, 3)

    output = merge_pdfs([first, second], {}, workspace)

    primary = output.primary
    assert primary.path.is_file()
    assert primary.name == "merged.pdf"
    assert len(PdfReader(str(primary.path)).pages) == 5


def test_merge_rejects_single_file(tmp_path: Path) -> None:
    workspace = build_workspace(tmp_path)
    only = workspace.uploads / "only.pdf"
    make_pdf(only, 1)

    try:
        merge_pdfs([only], {}, workspace)
    except ValueError as exc:
        assert "at least two" in str(exc).lower()
    else:
        raise AssertionError("Expected a validation error")
