import type { Metadata } from "next";
import FullEditor from "@/components/editor/FullEditor";

export const metadata: Metadata = {
  title: "Edit PDF — ChangeKaro",
  description: "Full PDF editing workspace with annotations, pages, OCR-ready tools and automatic saving.",
};

export default function EditPdfPage() {
  return <FullEditor />;
}
