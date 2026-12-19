import Link from "next/link";
import {
  CheckCircle2,
  Download,
  Gauge,
  Laptop,
  LockKeyhole,
  MousePointer2,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  UserCheck,
} from "lucide-react";
import ToolCard from "@/components/ToolCard";
import { CATEGORIES, POPULAR_SLUGS, TOOLS, toolsInCategory, getTool } from "@/lib/tools";

export function PopularTools() {
  const tools = POPULAR_SLUGS.map(getTool).filter((tool): tool is NonNullable<typeof tool> => Boolean(tool));
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="text-center">
        <h2 className="text-3xl font-bold tracking-tight text-ink dark:text-night-text sm:text-4xl">Popular PDF tools</h2>
        <p className="mt-3 text-muted dark:text-night-muted">The tools people use most, ready when you are.</p>
      </div>
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tools.map((tool) => (
          <ToolCard key={tool.slug} tool={tool} />
        ))}
      </div>
    </section>
  );
}

export function ToolDirectory({ full = false }: { full?: boolean }) {
  return (
    <section id="all-tools" className="bg-surface dark:bg-night-panel py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-ink dark:text-night-text sm:text-4xl">Complete tool directory</h2>
            <p className="mt-3 text-muted dark:text-night-muted">Everything we build is free and open to everyone.</p>
          </div>
          {!full && (
            <Link href="/tools" className="font-semibold text-primary hover:underline">
              View all tools →
            </Link>
          )}
        </div>

        <div className="mt-10 space-y-12">
          {CATEGORIES.map((category) => {
            const tools = toolsInCategory(category.key);
            return (
              <div key={category.key} id={category.key} className="scroll-mt-24">
                <h3 className="text-xl font-bold text-ink dark:text-night-text">{category.label}</h3>
                <p className="mt-1 text-sm text-muted dark:text-night-muted">{category.description}</p>
                {tools.length > 0 ? (
                  <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {tools.map((tool) => (
                      <ToolCard key={tool.slug} tool={tool} />
                    ))}
                  </div>
                ) : (
                  <div className="mt-5 rounded-xl border border-dashed border-line dark:border-night-border bg-white dark:bg-night-panel px-5 py-6 text-sm text-muted dark:text-night-muted">
                    Planned for a later release. Nothing here is shown as working yet.
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-10 text-center text-sm text-muted dark:text-night-muted">
          {TOOLS.filter((tool) => tool.implemented).length} of {TOOLS.length} planned tools are live.
        </p>
      </div>
    </section>
  );
}

const steps = [
  { icon: UploadCloud, title: "Upload your document", text: "Drag and drop files or browse from your device. No account required." },
  { icon: MousePointer2, title: "Select your operation", text: "Choose the PDF tool you need and adjust its options." },
  { icon: Download, title: "Download the result", text: "We process the file on our servers and give you a download link." },
];

export function HowItWorks() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="text-center">
        <h2 className="text-3xl font-bold tracking-tight text-ink dark:text-night-text sm:text-4xl">How it works</h2>
        <p className="mt-3 text-muted dark:text-night-muted">Three steps. That is all.</p>
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {steps.map((step, index) => (
          <div key={step.title} className="rounded-2xl border border-line dark:border-night-border bg-white dark:bg-night-panel p-6 shadow-card">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <step.icon size={23} />
            </span>
            <p className="mt-5 text-xs font-bold uppercase tracking-wider text-primary">Step {index + 1}</p>
            <h3 className="mt-1 text-lg font-semibold text-ink dark:text-night-text">{step.title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted dark:text-night-muted">{step.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

const benefits = [
  { icon: Sparkles, text: "Completely free" },
  { icon: UserCheck, text: "No account required" },
  { icon: MousePointer2, text: "Easy to use" },
  { icon: ShieldCheck, text: "Private document processing" },
  { icon: Laptop, text: "Works on mobile and desktop" },
  { icon: CheckCircle2, text: "Multiple PDF tools" },
  { icon: Gauge, text: "Fast, server-side processing" },
  { icon: LockKeyhole, text: "No unnecessary advertisements" },
];

export function WhyUs() {
  return (
    <section className="bg-surface dark:bg-night-panel py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-ink dark:text-night-text sm:text-4xl">Why use ChangeKaro?</h2>
          <p className="mt-3 text-muted dark:text-night-muted">A useful PDF toolkit, without the strings attached.</p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.map((benefit) => (
            <div key={benefit.text} className="flex items-center gap-3 rounded-xl border border-line dark:border-night-border bg-white dark:bg-night-panel px-4 py-4">
              <benefit.icon size={20} className="shrink-0 text-primary" />
              <span className="text-sm font-medium text-ink dark:text-night-text">{benefit.text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const faqs = [
  {
    question: "Is ChangeKaro really free?",
    answer: "Yes. Every available tool is free to use. There are no premium plans, subscriptions, payment gateways or paid features.",
  },
  {
    question: "Do I need an account?",
    answer: "No. You can use every tool without registering or signing in.",
  },
  {
    question: "Are my uploaded documents secure?",
    answer: "Uploads are validated, stored in an isolated workspace with a random name, and are never exposed as public files. Files are not used for AI training.",
  },
  {
    question: "How long are my files stored?",
    answer: "Working files are removed shortly after processing, and finished downloads expire after a short retention window (currently 6 hours, configurable by the server operator). Nothing is kept permanently.",
  },
  {
    question: "Which file formats are supported?",
    answer: "PDF tools accept PDF files. Image tools accept JPG, PNG and WebP; Word, Excel, PowerPoint and HTML tools accept their own formats. Each upload area lists exactly what it accepts.",
  },
  {
    question: "Can I use ChangeKaro on mobile?",
    answer: "Yes. The interface, upload controls and download flow are designed for phones, tablets and desktops.",
  },
  {
    question: "Is there a file-size limit?",
    answer: "Yes, to keep processing reliable. The local development limit is 512 MB; a public deployment may set a lower limit. The upload area reports rejected files clearly.",
  },
];

export function FAQ() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
      <div className="text-center">
        <h2 className="text-3xl font-bold tracking-tight text-ink dark:text-night-text sm:text-4xl">Frequently asked questions</h2>
        <p className="mt-3 text-muted dark:text-night-muted">The important details, without the fine print.</p>
      </div>
      <div className="mt-10 space-y-3">
        {faqs.map((faq) => (
          <details key={faq.question} className="group rounded-xl border border-line dark:border-night-border bg-white dark:bg-night-panel px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink dark:text-night-text">
              {faq.question}
              <span className="text-primary transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-sm leading-6 text-muted dark:text-night-muted">{faq.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
