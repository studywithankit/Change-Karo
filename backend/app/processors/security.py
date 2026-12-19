"""Security processors: protect, unlock, redact, compare."""

from __future__ import annotations

import difflib
import json
from pathlib import Path

from pypdf import PdfReader, PdfWriter

from app.core.storage import Workspace
from app.processors.base import Output
from app.processors.helpers import write_pdf


def protect_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    password = str(options.get("password", ""))
    confirmation = str(options.get("confirm_password", password))
    if len(password) < 4:
        raise ValueError("Use a password of at least 4 characters.")
    if password != confirmation:
        raise ValueError("The passwords do not match.")

    algorithm = str(options.get("algorithm", "AES-256"))
    writer = PdfWriter(clone_from=str(input_paths[0]))
    try:
        writer.encrypt(user_password=password, owner_password=password, algorithm=algorithm)
    except Exception:
        # AES needs the optional `cryptography` package. Fall back to RC4-128
        # so password protection still works when it is unavailable.
        try:
            writer = PdfWriter(clone_from=str(input_paths[0]))
            writer.encrypt(user_password=password, owner_password=password, algorithm="RC4-128")
        except Exception as exc:
            raise ValueError("This PDF could not be encrypted.") from exc

    path = write_pdf(writer, workspace.outputs, "protected.pdf")
    return Output.single(path, "protected.pdf", "application/pdf")


def unlock_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    password = str(options.get("password", ""))
    if not password:
        raise ValueError("Enter the password for this document.")

    reader = PdfReader(str(input_paths[0]))
    if not reader.is_encrypted:
        raise ValueError("This PDF is not password protected.")
    result = reader.decrypt(password)
    if not result:
        raise ValueError("The password is incorrect.")

    writer = PdfWriter()
    for page in reader.pages:
        writer.add_page(page)
    path = write_pdf(writer, workspace.outputs, "unlocked.pdf")
    return Output.single(path, "unlocked.pdf", "application/pdf")


def redact_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    try:
        import fitz
    except Exception as exc:
        raise ValueError("Redaction is unavailable on this server.") from exc

    document = fitz.open(str(input_paths[0]))
    targets = str(options.get("text", "")).splitlines()
    areas = options.get("areas")
    if isinstance(areas, str):
        try:
            areas = json.loads(areas)
        except json.JSONDecodeError as exc:
            raise ValueError("The redaction areas are invalid.") from exc
    if not isinstance(areas, list):
        areas = []

    if not any(target.strip() for target in targets) and not areas:
        raise ValueError("Select text or an area to redact.")

    for page in document:
        for target in targets:
            term = target.strip()
            if not term:
                continue
            for quad in page.search_for(term):
                page.add_redact_annot(quad, fill=(1, 1, 1))
        for area in areas:
            if not isinstance(area, dict):
                continue
            page_number = int(area.get("page", 1))
            if page_number != page.number + 1:
                continue
            rect = fitz.Rect(
                float(area.get("x", 0)),
                float(area.get("y", 0)),
                float(area.get("x2", 0)),
                float(area.get("y2", 0)),
            )
            if not rect.is_empty:
                page.add_redact_annot(rect, fill=(1, 1, 1))
        page.apply_redactions()

    extracted = "\n".join(page.get_text("text") for page in document).lower()
    for target in targets:
        if target.strip() and target.strip().lower() in extracted:
            document.close()
            raise ValueError("Redaction could not remove all occurrences of the selected text.")

    target_path = workspace.outputs / "redacted.pdf"
    document.save(str(target_path), garbage=4, deflate=True, clean=True)
    document.close()
    return Output.single(target_path, "redacted.pdf", "application/pdf")


def _text_lines(path: Path) -> list[str]:
    try:
        import fitz

        document = fitz.open(str(path))
        lines = [
            line.strip()
            for page in document
            for line in page.get_text("text").splitlines()
            if line.strip()
        ]
        document.close()
        return lines
    except Exception:
        reader = PdfReader(str(path))
        return [
            line.strip()
            for page in reader.pages
            for line in (page.extract_text() or "").splitlines()
            if line.strip()
        ]


def compare_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    if len(input_paths) < 2:
        raise ValueError("Upload two PDFs to compare.")

    older = _text_lines(input_paths[0])
    newer = _text_lines(input_paths[1])
    matcher = difflib.SequenceMatcher(None, older, newer)
    added: list[str] = []
    removed: list[str] = []
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag in {"insert", "replace"}:
            added.extend(newer[j1:j2])
        if tag in {"delete", "replace"}:
            removed.extend(older[i1:i2])

    report_lines = [
        "CHANGEKARO PDF COMPARISON",
        f"Added lines: {len(added)}",
        f"Removed lines: {len(removed)}",
        f"Similarity: {matcher.ratio() * 100:.1f}%",
        "",
        "REMOVED TEXT",
        *[f"- {line}" for line in removed[:200]],
        "",
        "ADDED TEXT",
        *[f"+ {line}" for line in added[:200]],
    ]

    try:
        import fitz

        document = fitz.open()
        page = document.new_page()
        y = 40
        for line in report_lines:
            if y > page.rect.height - 40:
                page = document.new_page()
                y = 40
            page.insert_text((40, y), line[:95], fontname="helv", fontsize=9, color=(0.15, 0.15, 0.15))
            y += 14
        target = workspace.outputs / "comparison.pdf"
        document.save(str(target))
        document.close()
        content_type = "application/pdf"
    except Exception:
        target = workspace.outputs / "comparison.txt"
        target.write_text("\n".join(report_lines), encoding="utf-8")
        content_type = "text/plain"

    return Output.single(target, target.name, content_type)
