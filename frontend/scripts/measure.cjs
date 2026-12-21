const fs = require("node:fs"),
  { spawnSync } = require("node:child_process");
const base = process.env.TEST_URL || "http://127.0.0.1:3000";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base))
  throw Error("Use a local production server");
const cli =
  process.env.LIGHTHOUSE_CLI || require.resolve("lighthouse/cli/index.js");
const rows = [];
for (const path of [
  "/",
  "/student-tools",
  "/resize-image",
  "/student-tools/signature-resizer",
  "/compress-pdf",
  "/merge-pdf",
  "/guides/resize-photo-for-online-form",
  "/student-tools/pdf-size-controller",
]) {
  const out = ".next/mobile-" + rows.length + ".json";
  const result = spawnSync(
    process.execPath,
    [
      cli,
      base + path,
      "--chrome-flags=--headless --disable-gpu",
      "--output=json",
      "--output-path=" + out,
      "--only-categories=performance,accessibility,seo",
      "--quiet",
    ],
    { stdio: "inherit" },
  );
  if (result.status) throw Error("Lighthouse failed " + path);
  const report = JSON.parse(fs.readFileSync(out, "utf8"));
  if (report.runtimeError) throw Error(report.runtimeError.message);
  const row = [
    path,
    ...["performance", "accessibility", "seo"].map((k) =>
      Math.round(100 * report.categories[k].score),
    ),
    ...[
      "first-contentful-paint",
      "largest-contentful-paint",
      "cumulative-layout-shift",
      "total-blocking-time",
      "server-response-time",
      "total-byte-weight",
    ].map((k) => Number(report.audits[k].numericValue.toFixed(3))),
  ];
  rows.push(row);
  console.log(row.join("|"));
  fs.writeFileSync(".next/metrics.json", JSON.stringify(rows));
}
