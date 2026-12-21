const fs = require("node:fs"),
  crypto = require("node:crypto");
const read = (p) => fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const hash = (p) =>
  crypto
    .createHash("sha256")
    .update(/\.(tsx?|css|json)$/.test(p) ? read(p) : fs.readFileSync(p))
    .digest("hex");
const files = [
  "lib/tools.ts",
  "lib/student/catalog.ts",
  "lib/student/reader.ts",
  "lib/student/limits.ts",
  "lib/student/jobs.ts",
  "lib/student/image.ts",
  "lib/student/pdf.ts",
  "lib/site.ts",
  "lib/guides.ts",
  "lib/topics.ts",
  "components/Examples.tsx",
  "public/application-example.json",
  "components/student/Kit.tsx",
  "components/student/Workspace.tsx",
  "components/student/shared.tsx",
  "app/student.css",
  ...fs
    .readdirSync("public")
    .filter((f) => /-example-.*\.(webp|avif)$|-preview.png$/.test(f))
    .map((f) => "public/" + f),
];
const report = JSON.parse(read(".next/seo-report.json")),
  baseline = "scripts/verified-content.json";
const now = Object.fromEntries(files.map((p) => [p, hash(p)]));
if (process.argv.includes("--record"))
  fs.writeFileSync(baseline, JSON.stringify(now, null, 2) + "\n");
const old = JSON.parse(read(baseline)),
  queue = [...report.errors, ...report.warnings];
for (const p of new Set([...Object.keys(now), ...Object.keys(old)]))
  if (now[p] !== old[p])
    queue.push({
      url: p,
      fix: /components|css|public/.test(p)
        ? "Compare both screenshots with the new interface"
        : "Verify capabilities, examples, metadata, dates and tool links",
    });
const presets = [
  ...read("lib/student/reader.ts").matchAll(
    /export const historical\w*=\{(.*?)\}/gs,
  ),
].map((m) =>
  Object.fromEntries(
    [...m[1].matchAll(/(\w+):"([^"]+)"/g)].map((v) => [v[1], v[2]]),
  ),
);
if (!presets.length)
  queue.push({ url: "requirement-reader", fix: "Verify preset inventory" });
const today = new Date().toISOString().slice(0, 10);
for (const item of presets)
  if (
    !item.url ||
    !item.verified ||
    !Date.parse(item.review) ||
    item.review <= today
  )
    queue.push({
      url: item.url,
      fix:
        "Recheck archived " +
        item.notification +
        " against authority and corrections before reuse",
    });
const inventory = [
  ...read(".next/server/app/sitemap.xml.body").matchAll(/<loc>(.*?)<\/loc>/g),
].map((m) => {
  const path = new URL(m[1]).pathname;
  const html = read(
    ".next/server/app/" + (path === "/" ? "index" : path.slice(1)) + ".html",
  );
  const field = (k) =>
    html.match(new RegExp('"' + k + '":"([0-9-]+)"'))?.[1] || null;
  return {
    path,
    published: field("datePublished"),
    changed: field("dateModified"),
    verified:
      path === "/student-tools/requirement-reader"
        ? presets[0]?.verified
        : null,
  };
});
fs.writeFileSync(
  ".next/review-queue.json",
  JSON.stringify({ checked: today, queue, presets, inventory }, null, 2),
);
console.log(
  inventory.length,
  "pages,",
  presets.length,
  "archived examples,",
  queue.length,
  "review items",
);
