import type { Metadata } from "next";

import { WatermarkStudio } from "@/components/WatermarkStudio";

export const metadata: Metadata = {
  title: "Watermark PDF — ChangeKaro",
  description: "Add text or image watermarks to PDF pages with live preview, custom positioning, rotation, and opacity.",
};

export default function WatermarkPdfPage() {
  return <WatermarkStudio />;
}
