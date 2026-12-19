export type CategoryKey = "organize" | "optimize" | "convert" | "edit" | "security" | "ai";

export type OptionField = {
  key: string;
  label: string;
  type: "text" | "textarea" | "password" | "select" | "number" | "checkbox" | "color";
  default: string | number | boolean;
  placeholder?: string;
  options?: { value: string; label: string }[];
};

export type Tool = {
  slug: string;
  name: string;
  description: string;
  category: CategoryKey;
  icon: string;
  implemented: boolean;
  multiple: boolean;
  accept: string[];
  options: OptionField[];
  note?: string;
};

const pdf = ["application/pdf", ".pdf"];
const images = ["image/jpeg", "image/png", "image/webp", ".jpg", ".jpeg", ".png", ".webp"];
const pdfImages = [...pdf, ...images];
const word = [".doc", ".docx"];
const excel = [".xls", ".xlsx"];
const ppt = [".ppt", ".pptx"];

const f = (
  key: string,
  label: string,
  type: OptionField["type"] = "text",
  defaultValue: OptionField["default"] = "",
  extra: Partial<OptionField> = {},
): OptionField => ({ key, label, type, default: defaultValue, ...extra });

export const TOOLS: Tool[] = [
  { slug: "merge-pdf", name: "Merge PDF", description: "Combine multiple PDFs into one document.", category: "organize", icon: "merge", implemented: true, multiple: true, accept: pdf, options: [] },
  { slug: "split-pdf", name: "Split PDF", description: "Separate pages or ranges into new files.", category: "organize", icon: "split", implemented: true, multiple: false, accept: pdf, options: [
    f("mode", "Split mode", "select", "individual", { options: [{ value: "individual", label: "One file per page" }, { value: "ranges", label: "Custom ranges" }, { value: "at", label: "Split at page numbers" }] }),
    f("pages", "Pages / ranges", "text", "", { placeholder: "e.g. 1-3;4-6 or 3,6" }),
  ] },
  { slug: "remove-pages", name: "Remove PDF Pages", description: "Delete pages you do not need.", category: "organize", icon: "trash", implemented: true, multiple: false, accept: pdf, options: [f("pages", "Pages to remove", "text", "", { placeholder: "e.g. 2,4-5" })] },
  { slug: "extract-pages", name: "Extract PDF Pages", description: "Pull selected pages into a new PDF.", category: "organize", icon: "scissors", implemented: true, multiple: false, accept: pdf, options: [f("pages", "Pages to extract", "text", "", { placeholder: "e.g. 1-3,7" })] },
  { slug: "organize-pdf", name: "Organize PDF", description: "Reorder, rotate, duplicate and delete pages.", category: "organize", icon: "layout", implemented: true, multiple: false, accept: pdf, options: [
    f("order", "New order", "text", "", { placeholder: "e.g. 3,1,2" }),
    f("rotate", "Rotate pages", "text", "", { placeholder: "e.g. 2:90,3:180" }),
    f("duplicate", "Duplicate pages", "text", "", { placeholder: "e.g. 1,2" }),
    f("delete", "Delete pages", "text", "", { placeholder: "e.g. 4,5" }),
  ] },

  { slug: "compress-pdf", name: "Compress PDF", description: "Reduce file size with real compression.", category: "optimize", icon: "minimize", implemented: true, multiple: false, accept: pdf, options: [
    f("mode", "Compression mode", "select", "recommended", { options: [{ value: "low", label: "Low (best quality)" }, { value: "recommended", label: "Recommended" }, { value: "high", label: "High (smallest)" }] }),
  ], note: "Actual before/after sizes are shown after processing; no reduction is promised." },
  { slug: "repair-pdf", name: "Repair PDF", description: "Attempt to recover a damaged document.", category: "optimize", icon: "wrench", implemented: true, multiple: false, accept: pdf, options: [], note: "Recovery may fail for severely damaged files." },
  { slug: "ocr-pdf", name: "OCR PDF", description: "Make scanned pages searchable.", category: "optimize", icon: "scan", implemented: true, multiple: false, accept: pdf, options: [
    f("language", "Language", "select", "eng", { options: [{ value: "eng", label: "English" }, { value: "hin", label: "Hindi" }, { value: "eng+hin", label: "English + Hindi" }] }),
    f("deskew", "Deskew pages", "checkbox", false),
  ] },

  { slug: "jpg-to-pdf", name: "JPG to PDF", description: "Turn images into a PDF document.", category: "convert", icon: "image", implemented: true, multiple: true, accept: images, options: [
    f("orientation", "Orientation", "select", "auto", { options: [{ value: "auto", label: "Automatic" }, { value: "portrait", label: "Portrait" }, { value: "landscape", label: "Landscape" }] }),
    f("page_size", "Page size", "select", "fit", { options: [{ value: "fit", label: "Fit to image" }, { value: "a4", label: "A4" }, { value: "letter", label: "Letter" }] }),
    f("margin", "Margin (pixels)", "number", 0),
  ] },
  { slug: "word-to-pdf", name: "Word to PDF", description: "Convert DOC and DOCX files to PDF.", category: "convert", icon: "filetext", implemented: true, multiple: true, accept: word, options: [] },
  { slug: "excel-to-pdf", name: "Excel to PDF", description: "Convert spreadsheets into PDF.", category: "convert", icon: "table", implemented: true, multiple: true, accept: excel, options: [] },
  { slug: "powerpoint-to-pdf", name: "PowerPoint to PDF", description: "Convert slides into PDF.", category: "convert", icon: "presentation", implemented: true, multiple: true, accept: ppt, options: [] },
  { slug: "html-to-pdf", name: "HTML to PDF", description: "Convert HTML files to PDF.", category: "convert", icon: "code", implemented: true, multiple: true, accept: [".html", ".htm"], options: [], note: "Only uploaded HTML files are accepted." },
  { slug: "pdf-to-jpg", name: "PDF to JPG", description: "Export each page as an image.", category: "convert", icon: "image", implemented: true, multiple: false, accept: pdf, options: [
    f("quality", "Image quality", "select", "medium", { options: [{ value: "low", label: "Low" }, { value: "medium", label: "Medium" }, { value: "high", label: "High" }] }),
    f("format", "Format", "select", "jpg", { options: [{ value: "jpg", label: "JPG" }, { value: "png", label: "PNG" }] }),
  ] },
  { slug: "pdf-to-word", name: "PDF to Word", description: "Convert selectable-text PDFs to DOCX.", category: "convert", icon: "filetext", implemented: true, multiple: false, accept: pdf, options: [], note: "Scanned documents need OCR first." },
  { slug: "pdf-to-excel", name: "PDF to Excel", description: "Extract tables into a spreadsheet.", category: "convert", icon: "table", implemented: true, multiple: false, accept: pdf, options: [], note: "Fails clearly if no tables are found." },
  { slug: "pdf-to-powerpoint", name: "PDF to PowerPoint", description: "Turn pages into slides.", category: "convert", icon: "presentation", implemented: true, multiple: false, accept: pdf, options: [] },
  { slug: "pdf-to-pdfa", name: "PDF to PDF/A", description: "Create an archival PDF/A file.", category: "convert", icon: "archive", implemented: true, multiple: false, accept: pdf, options: [
    f("level", "PDF/A level", "select", "2b", { options: [{ value: "1b", label: "PDF/A-1b" }, { value: "2b", label: "PDF/A-2b" }] }),
  ] },

  { slug: "rotate-pdf", name: "Rotate PDF", description: "Rotate all or selected pages.", category: "edit", icon: "rotate", implemented: true, multiple: false, accept: pdf, options: [
    f("angle", "Angle", "select", "90", { options: [{ value: "90", label: "90°" }, { value: "180", label: "180°" }, { value: "270", label: "270°" }] }),
    f("pages", "Pages (blank = all)", "text", "", { placeholder: "e.g. 1,3-4" }),
  ] },
  { slug: "page-numbers", name: "Add Page Numbers", description: "Add numbering with position options.", category: "edit", icon: "hash", implemented: true, multiple: false, accept: pdf, options: [
    f("position", "Position", "select", "bottom", { options: [{ value: "top", label: "Top" }, { value: "bottom", label: "Bottom" }] }),
    f("align", "Alignment", "select", "center", { options: [{ value: "left", label: "Left" }, { value: "center", label: "Center" }, { value: "right", label: "Right" }] }),
    f("format", "Format", "text", "Page {n}", { placeholder: "{n} and {total} are supported" }),
    f("start", "Starting number", "number", 1),
    f("font_size", "Font size", "number", 11),
  ] },
  { slug: "watermark-pdf", name: "Watermark PDF", description: "Stamp text or an image on pages.", category: "edit", icon: "droplet", implemented: true, multiple: true, accept: pdfImages, options: [
    f("mode", "Watermark type", "select", "text", { options: [{ value: "text", label: "Text" }, { value: "image", label: "Image (second file)" }] }),
    f("text", "Watermark text", "text", "CONFIDENTIAL"),
    f("position", "Position", "select", "center", { options: [{ value: "center", label: "Center" }, { value: "top-left", label: "Top left" }, { value: "bottom-right", label: "Bottom right" }] }),
    f("opacity", "Opacity", "number", 0.25),
    f("rotation", "Rotation", "number", 0),
    f("font_size", "Font size", "number", 48),
    f("color", "Colour", "color", "#E63946"),
  ] },
  { slug: "crop-pdf", name: "Crop PDF", description: "Trim page margins.", category: "edit", icon: "crop", implemented: true, multiple: false, accept: pdf, options: [
    f("pages", "Pages (blank = all)", "text", "", { placeholder: "e.g. 1-3" }),
    f("left", "Left (pt)", "number", 0), f("right", "Right (pt)", "number", 0),
    f("top", "Top (pt)", "number", 0), f("bottom", "Bottom (pt)", "number", 0),
  ] },
  { slug: "edit-pdf", name: "Edit PDF", description: "Insert text, images, shapes and annotations.", category: "edit", icon: "pen", implemented: true, multiple: true, accept: pdfImages, options: [],
    note: "Interactive editor with undo/redo. Existing text objects are not rewritten; new content is overlaid." },
  { slug: "pdf-forms", name: "PDF Forms", description: "Detect and fill existing form fields.", category: "edit", icon: "clipboard", implemented: true, multiple: false, accept: pdf, options: [
    f("fields", "Field values (JSON)", "textarea", "{}", { placeholder: '{"Name":"Asha"}' }),
  ] },

  { slug: "protect-pdf", name: "Protect PDF", description: "Encrypt a PDF with a password.", category: "security", icon: "lock", implemented: true, multiple: false, accept: pdf, options: [
    f("password", "Password", "password", ""),
    f("confirm_password", "Confirm password", "password", ""),
    f("algorithm", "Encryption", "select", "AES-256", { options: [{ value: "AES-256", label: "AES-256" }, { value: "AES-128", label: "AES-128" }] }),
  ] },
  { slug: "unlock-pdf", name: "Unlock PDF", description: "Remove restrictions with the right password.", category: "security", icon: "unlock", implemented: true, multiple: false, accept: pdf, options: [f("password", "Document password", "password", "")], note: "Unknown passwords are never bypassed." },
  { slug: "sign-pdf", name: "Sign PDF", description: "Place a visual signature on a document.", category: "security", icon: "signature", implemented: true, multiple: true, accept: pdfImages, options: [
    f("mode", "Signature type", "select", "typed", { options: [{ value: "typed", label: "Typed" }, { value: "draw", label: "Drawn / script" }, { value: "image", label: "Image (second file)" }] }),
    f("text", "Signature text", "text", ""),
    f("page", "Page number", "number", 1),
    f("x", "X position", "number", 60), f("y", "Y position", "number", 700),
    f("width", "Width", "number", 180), f("height", "Height", "number", 60),
  ], note: "Visual signature, not a certificate-backed digital signature." },
  { slug: "redact-pdf", name: "Redact PDF", description: "Permanently remove sensitive content.", category: "security", icon: "eraser", implemented: true, multiple: false, accept: pdf, options: [
    f("text", "Text to redact (one per line)", "textarea", ""),
    f("areas", "Areas (JSON)", "textarea", "[]", { placeholder: '[{"page":1,"x":10,"y":10,"x2":200,"y2":40}]' }),
  ] },
  { slug: "compare-pdf", name: "Compare PDF", description: "Show text added or removed between versions.", category: "security", icon: "gitcompare", implemented: true, multiple: true, accept: pdf, options: [] },

  { slug: "ai-summarizer", name: "AI Summarizer", description: "Summarise long documents into key points.", category: "ai", icon: "sparkles", implemented: true, multiple: false, accept: pdf, options: [f("sentences", "Number of key points", "number", 6)], note: "Extractive summarisation on the server; no training on your files." },
  { slug: "translate-pdf", name: "Translate PDF", description: "Translate document text between languages.", category: "ai", icon: "languages", implemented: true, multiple: false, accept: pdf, options: [
    f("source", "Source language", "select", "en", { options: [{ value: "en", label: "English" }, { value: "hi", label: "Hindi" }] }),
    f("target", "Target language", "select", "hi", { options: [{ value: "hi", label: "Hindi" }, { value: "en", label: "English" }] }),
  ], note: "Needs a translation engine and internet access on the server." },
  { slug: "pdf-to-markdown", name: "PDF to Markdown", description: "Extract structured Markdown from a PDF.", category: "ai", icon: "braces", implemented: true, multiple: false, accept: pdf, options: [] },
];

export const CATEGORIES: { key: CategoryKey; label: string; description: string }[] = [
  { key: "organize", label: "Organize PDF", description: "Arrange pages and documents." },
  { key: "optimize", label: "Optimize PDF", description: "Make files smaller and cleaner." },
  { key: "convert", label: "Convert PDF", description: "Move between PDF and other formats." },
  { key: "edit", label: "Edit PDF", description: "Change document content and layout." },
  { key: "security", label: "PDF Security", description: "Protect, sign and redact documents." },
  { key: "ai", label: "AI PDF Tools", description: "Text intelligence tools." },
];

export const POPULAR_SLUGS = [
  "merge-pdf", "split-pdf", "compress-pdf", "pdf-to-word", "word-to-pdf",
  "jpg-to-pdf", "pdf-to-jpg", "edit-pdf", "rotate-pdf", "protect-pdf",
  "unlock-pdf", "watermark-pdf",
];

export function getTool(slug: string): Tool | undefined {
  return TOOLS.find((tool) => tool.slug === slug);
}

export function toolsInCategory(category: CategoryKey): Tool[] {
  return TOOLS.filter((tool) => tool.category === category && tool.implemented);
}
