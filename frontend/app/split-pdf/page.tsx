import {meta} from "@/lib/site"
import {ToolHelp} from "@/components/Public"
import type { Metadata } from "next";

import { SplitPdfStudio } from "@/components/SplitPdfStudio";

export const metadata:Metadata=meta("/split-pdf","Split PDF online","Separate pages or custom ranges and download individual PDFs or a ZIP.")
export default function SplitPdfPage() {
  return <><SplitPdfStudio /><ToolHelp path="/split-pdf"/></>;
}
