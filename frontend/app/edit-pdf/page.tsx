import {meta} from "@/lib/site"
import {ToolHelp} from "@/components/Public"
import type { Metadata } from "next";
import FullEditor from "@/components/editor/FullEditor";

export const metadata:Metadata=meta("/edit-pdf","Edit PDF online","Add text, images and annotations, manage pages and export a PDF from the full editor.")
export default function EditPdfPage() {
  return <><h1 className="sr-only">Full PDF editor</h1><FullEditor /><ToolHelp path="/edit-pdf"/></>;
}
