import {meta} from "@/lib/site"
import {ToolHelp} from "@/components/Public"
import type { Metadata } from "next";

import { WatermarkStudio } from "@/components/WatermarkStudio";

export const metadata:Metadata=meta("/watermark-pdf","Watermark PDF","Add a text or image watermark with live positioning, rotation and opacity controls.")
export default function WatermarkPdfPage() {
  return <><WatermarkStudio /><ToolHelp path="/watermark-pdf"/></>;
}
