const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path"),
  os = require("node:os"),
  { spawnSync } = require("node:child_process");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "ck-audit-"));
try {
  const dir = path.join(root, ".next/server/app");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "robots.txt.body"), "");
  fs.writeFileSync(path.join(dir, "tools.json.body"), '{"tools":[]}');
  fs.writeFileSync(
    path.join(dir, "sitemap.xml.body"),
    "<loc>https://example.org/</loc><loc>https://example.org/other</loc>",
  );
  for (const name of ["index", "other"])
    fs.writeFileSync(
      path.join(dir, name + ".html"),
      '<title>Duplicate</title><main>same</main><a href="/bad">broken</a><img src="/missing"><script type="application/ld+json">invalid</script>',
    );
  const r = spawnSync(process.execPath, [path.resolve("scripts/seo.cjs")], {
    cwd: root,
  });
  assert.equal(r.status, 1);
  const report = fs.readFileSync(
    path.join(root, ".next/seo-report.json"),
    "utf8",
  );
  for (const key of [
    "unique title",
    "Fix link to /bad",
    "Add a discoverable",
    "Repair JSON-LD",
    "Describe image",
    "Correct canonical",
  ])
    assert.ok(report.includes(key), key);
  console.log("Intentional SEO regressions rejected");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
