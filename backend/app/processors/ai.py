"""Text-intelligence processors: summarizer, translate, PDF to Markdown."""

from __future__ import annotations

import re
import time
from collections import Counter
from pathlib import Path

from pypdf import PdfReader

from app.core.storage import Workspace
from app.processors.base import Output
from app.processors.helpers import clean_name

STOP_WORDS = {
    "a", "an", "the", "and", "or", "but", "if", "then", "of", "to", "in", "on", "at", "for",
    "with", "by", "from", "as", "is", "are", "was", "were", "be", "been", "being", "this",
    "that", "these", "those", "it", "its", "we", "our", "you", "your", "they", "their", "he",
    "she", "his", "her", "not", "no", "do", "does", "did", "have", "has", "had", "can", "will",
}


def _document(path: Path):
    import fitz

    return fitz.open(str(path))


def _page_texts(path: Path) -> list[str]:
    try:
        document = _document(path)
        texts = [page.get_text("text") for page in document]
        document.close()
        return texts
    except Exception:
        # pypdf fallback keeps text tools working without PyMuPDF.
        reader = PdfReader(str(path))
        if reader.is_encrypted:
            raise ValueError("This PDF is password protected. Unlock it first.")
        return [page.extract_text() or "" for page in reader.pages]


def ai_summarizer(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    pages = _page_texts(input_paths[0])
    sentences: list[str] = []
    for text in pages:
        for block in re.split(r"(?<=[.!?])\s+", text.replace("\n", " ")):
            candidate = re.sub(r"\s+", " ", block).strip()
            if len(candidate.split()) >= 5:
                sentences.append(candidate)

    if not sentences:
        raise ValueError("No readable text was found. Run OCR on scanned documents first.")

    count = max(1, min(20, int(options.get("sentences", 6))))
    words = Counter(
        word.lower()
        for sentence in sentences
        for word in re.findall(r"[A-Za-z]{3,}", sentence)
        if word.lower() not in STOP_WORDS
    )
    threshold = words.most_common(1)[0][1] if words else 1
    scored = []
    for index, sentence in enumerate(sentences):
        score = sum(words.get(word.lower(), 0) for word in re.findall(r"[A-Za-z]{3,}", sentence))
        scored.append((score / max(1, threshold), -index, sentence))
    best = sorted(scored, reverse=True)[:count]
    ordered = [sentence for _, _, sentence in sorted(best, key=lambda item: -item[1])]

    headings = [
        line.strip()
        for text in pages
        for line in text.splitlines()
        if 3 < len(line.strip()) < 80 and line.strip().istitle()
    ][:10]

    lines = ["SUMMARY", "=" * 8, ""]
    lines.extend(f"- {sentence}" for sentence in ordered)
    if headings:
        lines.extend(["", "IMPORTANT SECTIONS", "=" * 18, ""])
        lines.extend(f"- {heading}" for heading in headings)
    lines.extend(["", f"Source pages: {len(pages)}"])

    target = workspace.outputs / "summary.txt"
    target.write_text("\n".join(lines), encoding="utf-8")
    return Output.single(target, "summary.txt", "text/plain")


def translate_pdf(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    source = str(options.get("source", "en"))
    target_language = str(options.get("target", "hi"))
    if source == target_language:
        raise ValueError("Choose two different languages.")

    pages = _page_texts(input_paths[0])
    if not any(page.strip() for page in pages):
        raise ValueError("No readable text was found. Run OCR first.")

    try:
        from deep_translator import GoogleTranslator, MyMemoryTranslator
    except Exception as exc:
        raise ValueError("Translation is unavailable on this server.") from exc

    def translate_chunk(text: str) -> str:
        errors: list[str] = []
        for factory in (
            lambda: GoogleTranslator(source=source, target=target_language),
            lambda: MyMemoryTranslator(source=source, target=target_language),
        ):
            for attempt in range(2):
                try:
                    return str(factory().translate(text) or "")
                except Exception as exc:
                    errors.append(str(exc)[:120])
                    if attempt == 0:
                        time.sleep(1)
        raise ValueError("Translation service is unavailable or rate limited. Try again shortly.")

    translated: list[str] = []
    for page in pages:
        chunks = [page[index : index + 4500] for index in range(0, len(page), 4500)] or [""]
        translated.append("\n".join(translate_chunk(chunk) for chunk in chunks))

    try:
        import fitz

        document = fitz.open()
        for text in translated:
            page = document.new_page()
            page.insert_textbox(page.rect, text[:6000], fontsize=10, fontname="helv")
        output = workspace.outputs / "translated.pdf"
        document.save(str(output))
        document.close()
    except Exception as exc:
        output = workspace.outputs / "translated.txt"
        output.write_text("\n\n".join(translated), encoding="utf-8")

    content_type = "application/pdf" if output.suffix == ".pdf" else "text/plain"
    return Output.single(output, output.name, content_type)


def pdf_to_markdown(input_paths: list[Path], options: dict, workspace: Workspace) -> Output:
    markdown: list[str] = []
    for text in _page_texts(input_paths[0]):
        for raw in text.splitlines():
            line = raw.strip()
            if not line:
                continue
            if re.match(r"^[-*\u2022]\s+", line):
                markdown.append(f"- {re.sub(r'^[-*\u2022]\\s+', '', line)}")
            elif 3 < len(line) < 80 and (line.istitle() or line.isupper()):
                markdown.append(f"## {line}")
            else:
                markdown.append(line)
        markdown.append("")

    target = workspace.outputs / f"{clean_name(input_paths[0].stem, 'document')}.md"
    target.write_text("\n".join(markdown).strip() + "\n", encoding="utf-8")
    return Output.single(target, target.name, "text/markdown")
