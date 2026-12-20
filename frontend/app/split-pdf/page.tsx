import type { Metadata } from "next";

import { SplitPdfStudio } from "@/components/SplitPdfStudio";

export const metadata: Metadata = {
  title: "Split PDF Online — Extract and Separate PDF Pages",
  description:
    "Split PDF files online with ChangeKaro. Extract selected pages, separate every page, or divide PDFs into custom page ranges. Easy, fast, and secure.",
};

export default function SplitPdfPage() {
  return <SplitPdfStudio />;
}
