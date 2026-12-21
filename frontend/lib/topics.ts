import { directory } from "./site";
import { guides } from "./guides";
const rows = [
  [
    "PDF editing",
    "Can I correct existing text?",
    "Try selecting one word. Check font spacing after export. On a scan, adding a label leaves the underlying pixels intact. Edit the source for a paragraph rewrite.",
    "edit-pdf pdf-forms sign-pdf watermark-pdf page-numbers redact-pdf",
    "review-edited-pdf",
  ],
  [
    "PDF compression",
    "How can I get below 200 KB?",
    "Choose Under for a strict cap. Compare seals at high zoom. If quality fails, split at a section boundary only when multiple uploads are allowed.",
    "pdf-size-controller compress-pdf split-pdf remove-pages document-checker",
    "compress-pdf-without-losing-readability pdf-compression-methods",
  ],
  [
    "PDF conversion",
    "Will a spreadsheet fit?",
    "Set a print area and repeat headers. Compare totals on the last row and check for an extra page with a single column.",
    "jpg-to-pdf pdf-size-controller document-checker word-to-pdf excel-to-pdf powerpoint-to-pdf html-to-pdf pdf-to-jpg pdf-to-word pdf-to-excel pdf-to-powerpoint pdf-to-pdfa pdf-to-markdown",
    "convert-photo-to-pdf",
  ],
  [
    "PDF organization",
    "Which pages should I keep?",
    "Count the cover as file page one. For a cover followed by two certificates, extract pages 2–3 and check the backs before removing anything.",
    "merge-pdf split-pdf remove-pages organize-pdf extract-pages rotate-pdf crop-pdf page-numbers",
    "check-page-order",
  ],
  [
    "Image compression",
    "Why is my image still too large?",
    "A noisy background takes space. Crop the desk out first, then adjust JPEG quality. For a minimum limit go back to a higher quality original.",
    "compress-image resize-image-in-kb increase-image-size photo-resizer",
    "increase-image-file-size kb-vs-mb-vs-pixels",
  ],
  [
    "Image resizing",
    "How do I avoid stretched faces?",
    "Crop to the required shape before setting pixels. A 200 × 230 portrait has a 20:23 ratio. Check hair and chin before saving.",
    "resize-image crop-image convert-image rotate-image jpg-to-png png-to-jpg webp-to-jpg photo-resizer",
    "resize-photo-for-online-form",
  ],
  [
    "Signature preparation",
    "What if a dot disappears?",
    "Undo the crop. Leave a small white border on every side and check the faintest stroke before reducing quality. Confirm the ink rule in your notice.",
    "signature-resizer photo-resizer application-kit document-checker",
    "resize-signature-for-online-form",
  ],
  [
    "Government examination documents",
    "Can I upload a saved photo?",
    "Check the current notice for live capture first. If required, use the portal camera and prepare only the other uploads separately.",
    "requirement-reader signature-resizer application-kit",
    "prepare-documents-for-government-exams",
  ],
  [
    "Student application documents",
    "Can I prepare three different limits together?",
    "Use separate slots in Application Kit. Check each preview against its label before extracting files from the ZIP. Submit individual files unless the portal asks for an archive.",
    "photo-resizer signature-resizer application-kit pdf-size-controller document-checker",
    "prepare-scholarship-documents prepare-college-admission-documents",
  ],
  [
    "Passport photography",
    "Does passport size mean one fixed shape?",
    "Read the destination authority’s head height and background rules. A square crop and a 35 × 45 mm rectangle require different framing.",
    "passport-photo-maker photo-print-sheet crop-image",
    "passport-photo-printing",
  ],
  [
    "Mobile document scanning",
    "How do I keep a seal legible?",
    "Turn off flash, move away from reflections and keep the camera parallel. Retake a blurred page before adding it to the PDF.",
    "document-scanner jpg-to-pdf pdf-size-controller",
    "scan-certificates-on-mobile convert-photo-to-pdf",
  ],
  [
    "Document privacy",
    "Does cropping remove a private number?",
    "A crop can hide data that is still in the file. Use a dummy copy to test redaction and inspect the saved file. Avoid server tools for restricted documents.",
    "protect-pdf unlock-pdf redact-pdf crop-pdf compare-pdf",
    "review-edited-pdf",
  ],
  [
    "Optical character recognition",
    "Why is a scanned number wrong?",
    "Zoom in on zeros and the letter O. Compare every threshold to the notice before using recognised text for translation or a summary.",
    "ocr-pdf requirement-reader translate-pdf ai-summarizer pdf-to-markdown",
    "scan-certificates-on-mobile",
  ],
  [
    "Document troubleshooting",
    "The file opens locally. Why was it rejected?",
    "Check encoded format, bytes and pixel dimensions. If those pass, inspect filename rules and session expiry. If the file itself is corrupt, recover from the original first.",
    "document-checker repair-pdf convert-image",
    "why-photo-upload-fails",
  ],
  [
    "Printing and physical dimensions",
    "Why is the print smaller than expected?",
    "Print one copy at actual size and measure it. For a 35 mm target, a 31.5 mm print indicates 90% scaling. Check paper size and disable automatic fitting.",
    "photo-print-sheet change-image-dpi passport-photo-maker",
    "passport-photo-printing kb-vs-mb-vs-pixels",
  ],
];
export const topics = rows.map(
  ([name, question, answer, ids, articles], i) => ({
    name,
    question,
    answer,
    id: "topic-" + (i + 1),
    tools: ids.split(" ").map((id) => directory.find((t) => t.id === id)!),
    reading: articles
      .split(" ")
      .map((id) => guides.find((g) => g.slug === id)!),
  }),
);
export function pathway(path: string) {
  const matches = topics.filter((t) =>
    [...t.tools, ...t.reading].some((i) => i.path === path),
  );
  const preferred =
    path === "/student-tools/document-checker"
      ? 13
      : path === "/student-tools/pdf-size-controller"
        ? 1
        : path.endsWith("/photo-resizer")
          ? 8
          : path === "/jpg-to-pdf"
            ? 2
            : path === "/compress-pdf"
              ? 1
              : -1;
  const topic =
    topics[preferred] ??
    matches.find((t) => t.tools[0].path === path) ??
    matches[0];
  const related = [
    ...new Set([
      ...(path === "/student-tools/photo-resizer"
        ? topic.tools.slice(1)
        : topic.tools),
      ...matches.flatMap((m) => m.tools),
    ]),
  ]
    .filter((t) => t.path !== path)
    .slice(0, 4);
  return {
    topic,
    related,
    guide:
      topic.reading.find((g) => g.tool === path) ??
      guides.find((g) => g.tool === path) ??
      topic.reading[0],
  };
}
