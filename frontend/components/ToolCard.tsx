import Link from "next/link";
import {
  Archive,
  Braces,
  ClipboardList,
  Code2,
  Crop,
  Droplets,
  Eraser,
  FileText,
  GitCompareArrows,
  Hash,
  Image as ImageIcon,
  Languages,
  LayoutGrid,
  Lock,
  Merge,
  Minimize2,
  PenLine,
  PenTool,
  Presentation,
  RotateCw,
  ScanLine,
  Scissors,
  Sparkles,
  Table2,
  Trash2,
  Unlock,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Tool } from "@/lib/tools";

const ICONS: Record<string, LucideIcon> = {
  merge: Merge,
  split: Scissors,
  trash: Trash2,
  scissors: Scissors,
  layout: LayoutGrid,
  minimize: Minimize2,
  wrench: Wrench,
  scan: ScanLine,
  image: ImageIcon,
  filetext: FileText,
  table: Table2,
  presentation: Presentation,
  code: Code2,
  archive: Archive,
  rotate: RotateCw,
  hash: Hash,
  droplet: Droplets,
  crop: Crop,
  pen: PenLine,
  clipboard: ClipboardList,
  lock: Lock,
  unlock: Unlock,
  signature: PenTool,
  eraser: Eraser,
  gitcompare: GitCompareArrows,
  sparkles: Sparkles,
  languages: Languages,
  braces: Braces,
};

export default function ToolCard({ tool }: { tool: Tool }) {
  const Icon = ICONS[tool.icon] ?? FileText;
  return (
    <Link
      href={`/${tool.slug}`}
      className="group block rounded-2xl border border-line bg-white p-5 shadow-card transition-all hover:-translate-y-1 hover:border-primary hover:shadow-lift dark:border-night-border dark:bg-night-panel dark:hover:bg-night-elevated"
    >
      <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-white dark:bg-primary/20 dark:text-[#FF8A93]">
        <Icon size={21} />
      </span>
      <h3 className="text-base font-semibold text-ink dark:text-[#FF8A93]">{tool.name}</h3>
      <p className="mt-1.5 text-sm leading-6 text-muted dark:text-night-muted">{tool.description}</p>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary dark:text-[#FF8A93]">
        Open tool <span aria-hidden="true">→</span>
      </span>
    </Link>
  );
}
