"""Tool catalogue, option schemas and processor registry."""

from __future__ import annotations

from dataclasses import dataclass, field as dataclass_field
from typing import Any, Callable

from app.core.storage import Workspace
from app.processors import ai, convert, edit, merge, optimize, organize, security
from app.processors.base import Output

PDF = frozenset({".pdf"})
IMAGES = frozenset({".jpg", ".jpeg", ".png", ".webp"})
PDF_AND_IMAGES = PDF | IMAGES
WORD = frozenset({".doc", ".docx"})
EXCEL_IN = frozenset({".xls", ".xlsx"})
PPT_IN = frozenset({".ppt", ".pptx"})
HTML = frozenset({".html", ".htm"})

Processor = Callable[[list, dict, Workspace], Output]


def field(
    key: str,
    label: str,
    kind: str = "text",
    default: Any = "",
    **extra: Any,
) -> dict[str, Any]:
    return {"key": key, "label": label, "type": kind, "default": default, **extra}


@dataclass(frozen=True)
class ToolSpec:
    slug: str
    name: str
    description: str
    category: str
    icon: str
    accept: frozenset[str]
    multiple: bool
    options: tuple[dict[str, Any], ...] = dataclass_field(default_factory=tuple)
    note: str = ""
    implemented: bool = False


def spec(
    slug: str,
    name: str,
    description: str,
    category: str,
    icon: str,
    accept: frozenset[str],
    multiple: bool,
    options: tuple[dict[str, Any], ...] = (),
    note: str = "",
) -> ToolSpec:
    return ToolSpec(slug, name, description, category, icon, accept, multiple, options, note, True)


TOOLS: tuple[ToolSpec, ...] = (
    spec("merge-pdf", "Merge PDF", "Combine PDFs into one document.", "organize", "merge", PDF, True),
    spec("split-pdf", "Split PDF", "Extract pages or ranges into separate files.", "organize", "split", PDF, False, (
        field("mode", "Split mode", "select", "individual", options=[
            {"value": "individual", "label": "One file per page"},
            {"value": "ranges", "label": "Custom ranges (separate with ;)"},
            {"value": "at", "label": "Split at page numbers"},
        ]),
        field("pages", "Pages / ranges", "text", "", placeholder="e.g. 1-3;4-6 or 3,6"),
    )),
    spec("remove-pages", "Remove PDF Pages", "Delete pages you do not need.", "organize", "trash", PDF, False, (
        field("pages", "Pages to remove", "text", "", placeholder="e.g. 2,4-5"),
    )),
    spec("extract-pages", "Extract PDF Pages", "Pull selected pages into a new PDF.", "organize", "scissors", PDF, False, (
        field("pages", "Pages to extract", "text", "", placeholder="e.g. 1-3,7"),
    )),
    spec("organize-pdf", "Organize PDF", "Reorder, rotate, duplicate and delete pages.", "organize", "layout", PDF, False, (
        field("order", "New order", "text", "", placeholder="e.g. 3,1,2"),
        field("rotate", "Rotate pages", "text", "", placeholder="e.g. 2:90,3:180"),
        field("duplicate", "Duplicate pages", "text", "", placeholder="e.g. 1,2"),
        field("delete", "Delete pages", "text", "", placeholder="e.g. 4,5"),
    )),
    spec("compress-pdf", "Compress PDF", "Reduce file size with real compression.", "optimize", "minimize", PDF, False, (
        field("mode", "Compression mode", "select", "recommended", options=[
            {"value": "low", "label": "Low (best quality)"},
            {"value": "recommended", "label": "Recommended"},
            {"value": "high", "label": "High (smallest size)"},
        ]),
    ), note="Actual before/after sizes are shown after processing; no reduction is promised."),
    spec("repair-pdf", "Repair PDF", "Attempt to recover a damaged document.", "optimize", "wrench", PDF, False, (),
         note="Recovery is attempted with several libraries and may fail for severely damaged files."),
    spec("ocr-pdf", "OCR PDF", "Make scanned pages searchable.", "optimize", "scan", PDF, False, (
        field("language", "Language", "select", "eng", options=[
            {"value": "eng", "label": "English"},
            {"value": "hin", "label": "Hindi"},
            {"value": "eng+hin", "label": "English + Hindi"},
        ]),
        field("deskew", "Deskew pages", "checkbox", False),
    )),

    spec("jpg-to-pdf", "JPG to PDF", "Turn images into a PDF document.", "convert", "image", IMAGES, True, (
        field("orientation", "Orientation", "select", "auto", options=[
            {"value": "auto", "label": "Automatic"},
            {"value": "portrait", "label": "Portrait"},
            {"value": "landscape", "label": "Landscape"},
        ]),
        field("page_size", "Page size", "select", "fit", options=[
            {"value": "fit", "label": "Fit to image"},
            {"value": "a4", "label": "A4"},
            {"value": "letter", "label": "Letter"},
        ]),
        field("margin", "Margin (pixels)", "number", 0),
    )),
    spec("word-to-pdf", "Word to PDF", "Convert DOC and DOCX files to PDF.", "convert", "filetext", WORD, True),
    spec("excel-to-pdf", "Excel to PDF", "Convert spreadsheets into PDF.", "convert", "table", EXCEL_IN, True),
    spec("powerpoint-to-pdf", "PowerPoint to PDF", "Convert slides into PDF.", "convert", "presentation", PPT_IN, True),
    spec("html-to-pdf", "HTML to PDF", "Convert HTML files to PDF.", "convert", "code", HTML, True,
         note="Only uploaded HTML files are accepted; URL conversion is restricted."),
    spec("pdf-to-jpg", "PDF to JPG", "Export every page as an image.", "convert", "image", PDF, False, (
        field("quality", "Image quality", "select", "medium", options=[
            {"value": "low", "label": "Low"},
            {"value": "medium", "label": "Medium"},
            {"value": "high", "label": "High"},
        ]),
        field("format", "Format", "select", "jpg", options=[
            {"value": "jpg", "label": "JPG"},
            {"value": "png", "label": "PNG"},
        ]),
    )),
    spec("pdf-to-word", "PDF to Word", "Convert selectable-text PDFs to DOCX.", "convert", "filetext", PDF, False, (),
         note="Scanned documents need OCR first."),
    spec("pdf-to-excel", "PDF to Excel", "Extract tables into a spreadsheet.", "convert", "table", PDF, False,
         note="Fails clearly when no tables are found."),
    spec("pdf-to-powerpoint", "PDF to PowerPoint", "Turn pages into slides.", "convert", "presentation", PDF, False),
    spec("pdf-to-pdfa", "PDF to PDF/A", "Create an archival PDF/A document.", "convert", "archive", PDF, False, (
        field("level", "PDF/A level", "select", "2b", options=[
            {"value": "1b", "label": "PDF/A-1b"},
            {"value": "2b", "label": "PDF/A-2b"},
        ]),
    )),

    spec("rotate-pdf", "Rotate PDF", "Rotate all or selected pages.", "edit", "rotate", PDF, False, (
        field("angle", "Angle", "select", "90", options=[
            {"value": "90", "label": "90°"},
            {"value": "180", "label": "180°"},
            {"value": "270", "label": "270°"},
        ]),
        field("pages", "Pages (blank = all)", "text", "", placeholder="e.g. 1,3-4"),
    )),
    spec("page-numbers", "Add Page Numbers", "Add numbering with position options.", "edit", "hash", PDF, False, (
        field("position", "Position", "select", "bottom", options=[
            {"value": "top", "label": "Top"},
            {"value": "bottom", "label": "Bottom"},
        ]),
        field("align", "Alignment", "select", "center", options=[
            {"value": "left", "label": "Left"},
            {"value": "center", "label": "Center"},
            {"value": "right", "label": "Right"},
        ]),
        field("format", "Format", "text", "Page {n}", placeholder="{n} and {total} are supported"),
        field("start", "Starting number", "number", 1),
        field("font_size", "Font size", "number", 11),
    )),
    spec("watermark-pdf", "Watermark PDF", "Stamp text or an image on pages.", "edit", "droplet", PDF_AND_IMAGES, True, (
        field("mode", "Watermark type", "select", "text", options=[
            {"value": "text", "label": "Text"},
            {"value": "image", "label": "Image (upload as second file)"},
        ]),
        field("text", "Watermark text", "text", "CONFIDENTIAL"),
        field("position", "Position", "select", "center", options=[
            {"value": "center", "label": "Center"},
            {"value": "top-left", "label": "Top left"},
            {"value": "bottom-right", "label": "Bottom right"},
        ]),
        field("opacity", "Opacity", "number", 0.25),
        field("rotation", "Rotation", "number", 0),
        field("font_size", "Font size", "number", 48),
        field("color", "Colour", "color", "#E63946"),
    )),
    spec("crop-pdf", "Crop PDF", "Trim page margins.", "edit", "crop", PDF, False, (
        field("pages", "Pages (blank = all)", "text", "", placeholder="e.g. 1-3"),
        field("left", "Left (pt)", "number", 0),
        field("right", "Right (pt)", "number", 0),
        field("top", "Top (pt)", "number", 0),
        field("bottom", "Bottom (pt)", "number", 0),
    )),
    spec("edit-pdf", "Edit PDF", "Insert text, images, shapes and annotations.", "edit", "pen", PDF_AND_IMAGES, True, (
        field("operations", "Annotations (JSON)", "textarea", "[]", placeholder='[{"type":"text","page":1,"x":50,"y":60,"text":"Hello"}]'),
    ), note="Existing text objects are not rewritten; new content is overlaid on the rendered page."),
    spec("pdf-forms", "PDF Forms", "Detect and fill existing form fields.", "edit", "clipboard", PDF, False, (
        field("fields", "Field values (JSON)", "textarea", "{}", placeholder='{"Name":"Asha","Agree":"Yes"}'),
    )),

    spec("protect-pdf", "Protect PDF", "Encrypt a PDF with a password.", "security", "lock", PDF, False, (
        field("password", "Password", "password", ""),
        field("confirm_password", "Confirm password", "password", ""),
        field("algorithm", "Encryption", "select", "AES-256", options=[
            {"value": "AES-256", "label": "AES-256"},
            {"value": "AES-128", "label": "AES-128"},
        ]),
    )),
    spec("unlock-pdf", "Unlock PDF", "Remove restrictions with the correct password.", "security", "unlock", PDF, False, (
        field("password", "Document password", "password", ""),
    ), note="Unknown passwords are never bypassed."),
    spec("sign-pdf", "Sign PDF", "Place a visual signature on a document.", "security", "signature", PDF_AND_IMAGES, True, (
        field("mode", "Signature type", "select", "typed", options=[
            {"value": "typed", "label": "Typed"},
            {"value": "draw", "label": "Drawn / script"},
            {"value": "image", "label": "Image (upload as second file)"},
        ]),
        field("text", "Signature text", "text", ""),
        field("page", "Page number", "number", 1),
        field("x", "X position", "number", 60),
        field("y", "Y position", "number", 700),
        field("width", "Width", "number", 180),
        field("height", "Height", "number", 60),
    ), note="This is a visual signature image, not a certificate-backed digital signature."),
    spec("redact-pdf", "Redact PDF", "Permanently remove sensitive content.", "security", "eraser", PDF, False, (
        field("text", "Text to redact (one per line)", "textarea", ""),
        field("areas", "Areas (JSON)", "textarea", "[]", placeholder='[{"page":1,"x":10,"y":10,"x2":200,"y2":40}]'),
    )),
    spec("compare-pdf", "Compare PDF", "Show text added or removed between versions.", "security", "gitcompare", PDF, True),

    spec("ai-summarizer", "AI Summarizer", "Summarise long documents into key points.", "ai", "sparkles", PDF, False, (
        field("sentences", "Number of key points", "number", 6),
    ), note="Extractive summarisation runs on the server; no document is used for model training."),
    spec("translate-pdf", "Translate PDF", "Translate document text between languages.", "ai", "languages", PDF, False, (
        field("source", "Source language", "select", "en", options=[
            {"value": "en", "label": "English"},
            {"value": "hi", "label": "Hindi"},
        ]),
        field("target", "Target language", "select", "hi", options=[
            {"value": "hi", "label": "Hindi"},
            {"value": "en", "label": "English"},
        ]),
    ), note="Requires a translation engine on the server and internet access."),
    spec("pdf-to-markdown", "PDF to Markdown", "Extract structured Markdown from a PDF.", "ai", "braces", PDF, False),
)

TOOL_MAP: dict[str, ToolSpec] = {tool.slug: tool for tool in TOOLS}

PROCESSORS: dict[str, Processor] = {
    "merge-pdf": merge.merge_pdfs,
    "split-pdf": organize.split_pdf,
    "remove-pages": organize.remove_pages,
    "extract-pages": organize.extract_pages,
    "organize-pdf": organize.organize_pdf,
    "compress-pdf": optimize.compress_pdf,
    "repair-pdf": optimize.repair_pdf,
    "ocr-pdf": optimize.ocr_pdf,
    "jpg-to-pdf": convert.jpg_to_pdf,
    "word-to-pdf": convert.word_to_pdf,
    "excel-to-pdf": convert.excel_to_pdf,
    "powerpoint-to-pdf": convert.powerpoint_to_pdf,
    "html-to-pdf": convert.html_to_pdf,
    "pdf-to-jpg": convert.pdf_to_jpg,
    "pdf-to-word": convert.pdf_to_word,
    "pdf-to-excel": convert.pdf_to_excel,
    "pdf-to-powerpoint": convert.pdf_to_powerpoint,
    "pdf-to-pdfa": convert.pdf_to_pdfa,
    "rotate-pdf": organize.rotate_pdf,
    "page-numbers": edit.add_page_numbers,
    "watermark-pdf": edit.watermark_pdf,
    "crop-pdf": edit.crop_pdf,
    "edit-pdf": edit.edit_pdf,
    "pdf-forms": edit.pdf_forms,
    "protect-pdf": security.protect_pdf,
    "unlock-pdf": security.unlock_pdf,
    "sign-pdf": edit.sign_pdf,
    "redact-pdf": security.redact_pdf,
    "compare-pdf": security.compare_pdf,
    "ai-summarizer": ai.ai_summarizer,
    "translate-pdf": ai.translate_pdf,
    "pdf-to-markdown": ai.pdf_to_markdown,
}

CATEGORIES: tuple[dict[str, str], ...] = (
    {"key": "organize", "label": "Organize PDF", "description": "Arrange pages and documents."},
    {"key": "optimize", "label": "Optimize PDF", "description": "Make files smaller and cleaner."},
    {"key": "convert", "label": "Convert PDF", "description": "Move between PDF and other formats."},
    {"key": "edit", "label": "Edit PDF", "description": "Change document content and layout."},
    {"key": "security", "label": "PDF Security", "description": "Protect, sign and redact documents."},
    {"key": "ai", "label": "AI PDF Tools", "description": "Text intelligence tools."},
)

POPULAR_SLUGS = (
    "merge-pdf", "split-pdf", "compress-pdf", "pdf-to-word", "word-to-pdf",
    "jpg-to-pdf", "pdf-to-jpg", "edit-pdf", "rotate-pdf", "protect-pdf",
    "unlock-pdf", "watermark-pdf",
)


def get_tool(slug: str) -> ToolSpec | None:
    return TOOL_MAP.get(slug)


def is_implemented(slug: str) -> bool:
    return slug in PROCESSORS


def list_tools() -> list[dict[str, Any]]:
    return [
        {
            "slug": tool.slug,
            "name": tool.name,
            "description": tool.description,
            "category": tool.category,
            "icon": tool.icon,
            "implemented": slug in PROCESSORS,
            "multiple": tool.multiple,
            "accept": sorted(tool.accept),
            "options": list(tool.options),
            "note": tool.note,
        }
        for slug, tool in TOOL_MAP.items()
    ]
