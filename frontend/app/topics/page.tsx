import { topics } from "@/lib/topics";
import { meta } from "@/lib/site";
import { Crumbs, Links, Collection } from "@/components/Public";
export const metadata = meta(
  "/topics",
  "Document tasks and troubleshooting",
  "Choose a workflow for editing PDFs, preparing application files, checking scans or printing a photo. Find a worked example and a fix for each task.",
);
export default function Page() {
  return (
    <div className="st st-stack">
      <Crumbs path="/topics" name="Topics" />
      <h1>What do you need to do?</h1>
      <Collection
        path="/topics"
        title="Document tasks"
        items={topics.map((t) => ({ name: t.name, path: "/topics#" + t.id }))}
      />
      <Links list={topics.map((t) => ({ name: t.name, path: "#" + t.id }))} />
      <a href="/file-size-calculator">
        Calculate an upload limit or print a measurement sheet
      </a>
      {topics.map((t) => (
        <section key={t.id} id={t.id} className="st-card st-stack">
          <h2>{t.name}</h2>
          <h3>{t.question}</h3>
          <p>{t.answer}</p>
          <Links list={t.tools} />
          {t.reading.map((g) => (
            <a key={g.path} href={g.path}>
              {g.title}
            </a>
          ))}
        </section>
      ))}
      <a href="/privacy">Check processing and privacy before choosing a tool</a>
    </div>
  );
}
