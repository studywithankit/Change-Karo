import {ToolDirectory} from "@/components/Sections"
import {directory,meta} from "@/lib/site"
import {students} from "@/lib/student/catalog"
import {Links,Collection} from "@/components/Public"
import Find from "@/components/Find"
export const metadata=meta("/tools","All PDF, photo and student tools","Find a PDF converter, the full editor or a local tool for sizing, checking and preparing application documents.")
export default function ToolsPage() {
  return (
    <>
      <section className="border-b border-line bg-surface px-4 py-14 dark:border-night-border dark:bg-night-panel sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-4xl font-extrabold tracking-tight text-ink dark:text-night-text">All tools</h1>
          <p className="mt-3 max-w-2xl text-muted dark:text-night-muted">
            Student and image tools run on your device. Server tools need a connection and upload files for processing.
          </p>
        </div>
      </section>
      <Collection title="All tools" path="/tools" items={directory}/>
      <Find/><section className="st st-stack"><h2><a href="/student-tools">Student and image tools</a></h2><Links list={students}/></section>
      <ToolDirectory full />
    </>
  );
}
