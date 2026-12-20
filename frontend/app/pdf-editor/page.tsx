import type { Metadata } from "next";

import PdfEditor from "@/components/PdfEditor";

export const metadata: Metadata = {
  title: "Full PDF Editor Online — Edit, Annotate & Organize PDFs",
  description:
    "Open and edit PDF documents in ChangeKaro Full PDF Editor. Add text, images, shapes, annotations, and manage pages online for free.",
};

export default function FullPdfEditorPage() {
  return <PdfEditor />;
}
