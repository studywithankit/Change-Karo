import { meta } from "@/lib/site";
import { Crumbs } from "@/components/Public";
import Calculator from "./Calculator";
export const metadata = meta(
  "/file-size-calculator",
  "File size calculator for upload limits",
  "Convert KB, KiB, MB and MiB into an exact byte ceiling. Print a 35 × 45 mm reference and download a blank application checklist.",
);
export default function Page() {
  return (
    <article className="st st-stack">
      <Crumbs path="/file-size-calculator" name="File size calculator" />
      <h1>File size calculator for online forms</h1>
      <p>
        Under 50 KB allows 49,999 bytes. At most 50 KB allows 50,000 bytes. Use
        KiB only when the form counts 1,024 bytes per unit.
      </p>
      <Calculator />
      <a href="/student-tools/document-checker">
        Compare a file with your requirements
      </a>
      <h2>Application checklist</h2>
      <ol>
        {[
          "Record the current notice, page and correction date.",
          "Check live capture or file upload for each slot.",
          "Record format, byte limits, width, height and background.",
          "Open every saved copy. Compare names, dates and seals.",
          "Check the portal preview and keep your receipt.",
        ].map((s) => (
          <li key={s}>□ {s}</li>
        ))}
      </ol>
      <a href="/upload-requirements.csv" download>
        Download a blank requirements sheet (CSV)
      </a>
      <h2>Print a size reference</h2>
      <p>
        Choose actual size (100%). Measure the outside edges before comparing a
        cut photo. This is an example, not an official specification.
      </p>
      <div
        style={{
          width: "35mm",
          height: "45mm",
          boxSizing: "border-box",
          border: "1px solid",
          display: "grid",
          placeItems: "center",
          breakInside: "avoid",
        }}
      >
        35 × 45 mm
      </div>
      <a href="/guides/passport-photo-printing">
        Work out print pixels and margins
      </a>
      <a href="/student-tools/application-kit">Prepare the files together</a>
    </article>
  );
}
