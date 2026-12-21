const fs = require("node:fs"),
  { parse } = require("next/dist/compiled/node-html-parser");
const root = ".next/server/app/",
  read = (p) => fs.readFileSync(root + p, "utf8");
const xml = read("sitemap.xml.body"),
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]));
const origin = urls[0].origin,
  paths = new Set(urls.map((u) => u.pathname)),
  errors = [],
  warnings = [],
  graph = new Map(),
  seen = new Map(),
  external = new Map(),
  types = {};
const bad = (url, fix) => errors.push({ url, fix }),
  warn = (url, fix) => warnings.push({ url, fix });
const sensitive =
  /^\/(?:api|jobs|storage|uploads|outputs|downloads|_next|dev|debug|admin|private|\.env)(\/|$)|[?&](?:token|password|email|filename|secret|key)=/i;
if (
  process.env.NEXT_PUBLIC_SITE_URL &&
  origin !== process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "")
)
  bad("/", "Match configured production origin");
const robots = read("robots.txt.body");
if (
  !origin.startsWith("https://") ||
  /localhost|127\.0\.0\.1/.test(origin) ||
  paths.size !== urls.length ||
  !robots.includes("Sitemap: " + origin + "/sitemap.xml") ||
  /^Disallow: \/\s*$/m.test(robots)
)
  bad(
    "/",
    "Use one public HTTPS origin and unique sitemap entries. Check robots.",
  );
for (const key of ["api", "uploads", "jobs", "outputs", "downloads", "storage"])
  if (!robots.includes("Disallow: /" + key + "/"))
    bad("/robots.txt", "Exclude " + key);
const tools = JSON.parse(read("tools.json.body")).tools;
for (const t of tools)
  if (!paths.has(t.path)) bad(t.path, "Add missing tool to sitemap");
for (const file of fs
  .readdirSync(root, { recursive: true })
  .filter((f) => f.endsWith(".html"))) {
  const route =
    "/" +
    file
      .replaceAll("\\", "/")
      .replace(/\.html$/, "")
      .replace(/^index$/, "");
  if (
    !paths.has(route) &&
    !["/_not-found", "/_global-error"].includes(route) &&
    !["/404", "/500"].includes(route)
  )
    bad(route, "Include public static page or explicitly review exclusion");
}
let assets = 0;
for (const u of urls) {
  const p = u.pathname;
  if (
    u.href !== origin + p ||
    sensitive.test(p) ||
    p.includes("..") ||
    p.includes("//") ||
    p !== p.toLowerCase() ||
    (p.length > 1 && p.endsWith("/"))
  ) {
    bad(p, "Remove unsafe or duplicate sitemap entry");
    continue;
  }
  const f = (p === "/" ? "index" : p.slice(1)) + ".html";
  if (!fs.existsSync(root + f)) {
    bad(p, "Missing generated HTML");
    continue;
  }
  const raw = read(f),
    doc = parse(raw),
    all = (s) => doc.querySelectorAll(s),
    get = (s, a = "content") => doc.querySelector(s)?.getAttribute(a);
  const title = doc.querySelector("title")?.text.trim(),
    desc = get("meta[name=description]"),
    main = doc.querySelector("main")?.text.trim();
  for (const [key, v] of Object.entries({ title, desc, main })) {
    const id = key + ":" + v?.replace(/\s+/g, " ").trim().toLowerCase();
    if (!v?.trim() || seen.has(id))
      bad(
        p,
        "Provide unique " +
          key +
          " (other page " +
          (seen.get(id) || "missing") +
          ")",
      );
    seen.set(id, p);
  }
  if (
    all("h1").length !== 1 ||
    !doc.querySelector("h1")?.text.trim() ||
    /page (?:not found|does not exist)/i.test(title)
  )
    bad(p, "Provide a descriptive H1 and actual content");
  if (
    all("link[rel=canonical]").length !== 1 ||
    new URL(get("link[rel=canonical]", "href") || "https://invalid.invalid")
      .href !== u.href
  )
    bad(p, "Correct canonical URL");
  if (
    all("meta[name=robots],meta[name=googlebot]").some((m) =>
      /noindex|none|nofollow/i.test(m.getAttribute("content")),
    )
  )
    bad(p, "Review indexing directive");
  for (const k of ["title", "description", "image", "url"])
    if (!get('meta[property="og:' + k + '"]')) bad(p, "Set og:" + k);
  if (!get('meta[name="twitter:card"]')) bad(p, "Add sharing card");
  for (const img of all("img"))
    if (!img.hasAttribute("alt")) bad(p, "Describe image or mark decorative");
  const count = all("img,script[src],link[rel=stylesheet]").length;
  assets = Math.max(assets, count);
  if (count > 32 || raw.length > 350000)
    warn(
      p,
      "Review " + count + " assets and " + raw.length + " HTML characters",
    );
  for (const name of ["og:image", "twitter:image"]) {
    const image = get(
      name === "og:image"
        ? 'meta[property="og:image"]'
        : 'meta[name="twitter:image"]',
    );
    if (
      !image ||
      !image.startsWith(origin + "/") ||
      !fs.existsSync("public" + new URL(image).pathname)
    )
      bad(p, "Use a local public preview image");
  }
  const links = [];
  graph.set(p, links);
  for (const a of all("a[href],img[src],script[src],link[rel=stylesheet]")) {
    const value = a.getAttribute("href") || a.getAttribute("src");
    if (!value || /^(mailto:|tel:|data:)/.test(value)) continue;
    const link = new URL(value, u);
    if (link.protocol !== "https:") bad(p, "Use HTTPS for " + value);
    if (link.origin !== origin) {
      external.set(link.href, p);
      continue;
    }
    const l = link.pathname;
    if (l.startsWith("/_next/") && a.tagName !== "A") continue;
    if (sensitive.test(l + link.search)) {
      bad(p, "Remove sensitive link");
      continue;
    }
    if (paths.has(l)) {
      links.push(l);
      continue;
    }
    if (
      l !== "/pdf-editor" &&
      !fs.existsSync("public" + l) &&
      !fs.existsSync(root + l.slice(1) + ".body")
    )
      bad(p, "Fix link to " + l);
  }
  const schema = [];
  for (const el of all('script[type="application/ld+json"]')) {
    try {
      const s = JSON.parse(el.innerHTML),
        t = s["@type"];
      if (
        s["@context"] !== "https://schema.org" ||
        !t ||
        (t === "BreadcrumbList" &&
          !s.itemListElement?.every(
            (v, i) =>
              v.position === i + 1 && v.name && v.item.startsWith(origin + "/"),
          )) ||
        (t === "Article" &&
          (!s.headline || !s.author?.name || !Date.parse(s.dateModified))) ||
        (t === "WebApplication" &&
          (!s.name || s.url !== origin + p || !s.offers)) ||
        (t === "CollectionPage" && !s.mainEntity?.itemListElement?.length)
      )
        throw Error();
      schema.push(t);
      types[t] = (types[t] || 0) + 1;
    } catch {
      bad(p, "Repair JSON-LD fields or syntax");
    }
  }
  if (tools.some((t) => t.path === p) && !schema.includes("WebApplication"))
    bad(p, "Include matching application data");
}
const reached = new Set(["/"]);
for (const p of reached) for (const l of graph.get(p) || []) reached.add(l);
for (const p of paths)
  if (!reached.has(p)) bad(p, "Add a discoverable link from a reachable page");
async function live() {
  const base = process.env.TEST_URL || "http://127.0.0.1:3000";
  if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base))
    throw Error("Use local TEST_URL");
  const b = await require("playwright-core").chromium.launch({
    channel: "chrome",
  });
  try {
    const page = await b.newPage({
      viewport: { width: 360, height: 800 },
      isMobile: true,
      hasTouch: true,
    });
    for (const p of paths) {
      const r = await page.goto(base + p);
      await page.evaluate(() => document.fonts.ready);
      if (
        r.status() !== 200 ||
        page.url() !== base + p ||
        /noindex/i.test(r.headers()["x-robots-tag"] || "")
      )
        bad(p, "Serve a direct indexable 200");
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        )
      )
        bad(p, "Fix mobile overflow");
      if (p === "/file-size-calculator") {
        await page.locator("input[type=number]").fill("200");
        await page.getByText("199,999 bytes").waitFor({ timeout: 3000 });
        await page.locator("input[type=checkbox]").uncheck();
        await page.getByText("200,000 bytes").waitFor({ timeout: 3000 });
      }
    }
    for (const p of [
      "/dev/private",
      "/missing-example",
      "/guides/missing",
      "/student-tools/missing",
    ])
      if ((await fetch(base + p, { redirect: "manual" })).status !== 404)
        bad(p, "Return 404");
    const slash = await fetch(base + "/topics/", { redirect: "manual" });
    if (
      slash.status !== 308 ||
      new URL(slash.headers.get("location"), base).pathname !== "/topics"
    )
      bad("/topics/", "Normalize slash in one redirect");
  } finally {
    await b.close();
  }
}
(async () => {
  if (process.argv.includes("--live")) await live();
  if (process.argv.includes("--external"))
    for (const [url, p] of external)
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(12000) });
        await r.body?.cancel();
        if (!r.ok) warn(p, "Verify " + url + " returned " + r.status);
      } catch {
        warn(p, "Verify unreachable reference " + url);
      }
  const report = {
    pages: paths.size,
    reached: reached.size,
    types,
    assets,
    external: [...external.keys()],
    errors,
    warnings,
    opportunities: warnings.length
      ? "Review affected routes"
      : "Review real queries and completion outcomes when available",
  };
  fs.writeFileSync(".next/seo-report.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report).slice(0, 1700));
  if (errors.length) process.exitCode = 1;
})();
