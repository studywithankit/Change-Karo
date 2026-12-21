import { notFound, permanentRedirect } from "next/navigation";
import { getTool } from "@/lib/tools";

export default async function LegacyToolPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!getTool(slug)) notFound();
  permanentRedirect(`/${slug}`);
}
