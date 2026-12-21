import {meta} from "@/lib/site"
import {ToolHelp} from "@/components/Public"
import type { Metadata } from "next";

import PdfEditor from "@/components/editor/FullEditor";

export const dynamic = "force-dynamic";

export const metadata:Metadata={...meta("/edit-pdf","Full PDF Editor","Edit PDF pages, add text and annotations and review your changes."),robots:{index:false,follow:true}}
export default function FullPdfEditorPage() {
  return <><h1 className="sr-only">Full PDF editor</h1><PdfEditor /></>;
}
