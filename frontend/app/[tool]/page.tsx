import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CropWorkspace from "@/components/CropWorkspace";
import ToolRunner from "@/components/ToolRunner";
import { TOOLS, getTool } from "@/lib/tools";

export function generateStaticParams() {
  return TOOLS.map((tool) => ({ tool: tool.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tool: string }>;
}): Promise<Metadata> {
  const { tool: slug } = await params;
  if (slug === "crop-pdf") return { title: "Crop PDF Online Free – Remove PDF Margins | Change Karo", description: "Crop individual pages, trim white margins and preview your PDF in the browser for free." };
  const tool = getTool(slug);
  return {
    title: tool ? `${tool.name} — ChangeKaro` : "PDF Tool — ChangeKaro",
    description: tool?.description ?? "Free PDF tools.",
  };
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ tool: string }>;
}) {
  const { tool: slug } = await params;
  if (!getTool(slug)) notFound();
  if (slug === "crop-pdf") return <CropWorkspace />;
  return <ToolRunner slug={slug} />;
}
