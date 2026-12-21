# Production checks • 21 December 2026

Run from frontend with the lockfile dependencies. npm run build runs Next, scripts/seo.cjs, tests/seo-negative.cjs and scripts/review.cjs. Use npm run seo:audit to repeat static checks. The gate checks generated Next HTML and sitemap output so a client script cannot mask missing content. The negative test uses a temporary directory with missing and duplicate metadata, invalid schema, a broken URL and an orphan. It must fail its inner audit. Next’s bundled HTML parser and generated file layout are internal dependencies. Retest them when upgrading Next.

Set TEST_URL to the local HTTP origin including port after npm run start. npm run seo:live visits every URL at 360 px, checks status, redirects, calculator interactions and mobile width, then exercises tests/public.cjs for legacy redirects, unknown routes, unique metadata, canonical query removal, JSON-LD and tool coverage. Run npm run seo:review separately for public reference checks. Inspect .next/seo-report.json and .next/review-queue.json. External failures require review because some hosts reject automated requests. No external calls are required by the audit during a build.

## Scope and deployment

* The previous public base https://change-karo-u4y4.vercel.app responded with HTTP 200. The public deployment was unchanged. Set NEXT_PUBLIC_SITE_URL to the selected HTTPS origin without a subpath. The canonical, tools feed, robots, image entries, social tags and sitemap share the origin. Keep legacy editor state on /pdf-editor with noindex and canonical /edit-pdf.
* Static validation compares page paths, duplicate metadata and main content, social and application markup, images, links, robots exclusions and graph traversal. Asset review thresholds are 32 elements or 350,000 HTML characters. These are review signals, not ranking criteria. The audit is heuristic. It cannot prove absence of all soft errors or links created after an interaction.
* Redirect HTTP and alternate production hostnames once at the hosting provider after ownership is confirmed. Keep previews private. Check the final host, robots and canonical with a public URL inspection. A local build cannot verify CDN behavior, Google-selected canonicals or indexed URLs.
* Exclude private files from public storage, require authorization at the API and expire jobs. Robots exclusions do not secure files. Do not submit query strings, application files or private dashboard data.
* Google and Bing verification environment variables already exist in app/layout.tsx. The owner must verify properties and submit /sitemap.xml through the webmaster consoles. Monitor discovery and errors with [Bing sitemap guidance](https://www2.bing.com/webmasters/help/sitemaps-3b5cf6ed).

## Local mobile lab

Single mobile simulations in Chrome with Lighthouse 13.9.1 on the production server. Run npm run seo:measure with TEST_URL and LIGHTHOUSE_CLI pointing to the CLI index.js of an optional local Lighthouse install. JSON output stays under .next. All times in ms. Server response is the Lighthouse response audit, not field TTFB. Bytes are total transferred. Runs may overlap other tests. No field INP, real-user memory, network or traffic data was available.

URL|Performance|Accessibility|SEO|FCP|LCP|CLS|TBT|Server|Bytes
---|---|---|---|---|---|---|---|---|---
/|97|100|100|933.429|933.429|0|187.785|31|589257
/student-tools|99|96|100|762.432|762.432|0|97|5|578399
/resize-image|96|100|100|925.381|925.381|0|240|17|597938
/student-tools/signature-resizer|99|100|100|833.427|833.427|0|96|9|573968
/compress-pdf|95|100|100|983.586|983.586|0|273|6|598428
/merge-pdf|99|100|100|917.506|917.506|0|117.5|8|790134
/guides/resize-photo-for-online-form|97|100|100|819.932|819.932|0|183|75|570999
/student-tools/pdf-size-controller|99|100|100|819.75|819.75|0|132|5|573938

The first local run measured Merge PDF CLS 0.171 and performance 91. A later run after font preload, optional display and initial rendering of option defaults recorded CLS 0 and performance 99. This is a lab observation with multiple changes. Student tools now split kit and reader code, worker failure releases resources, empty searches skip filtering and example assets use responsive encodings and cache headers. The first run also revealed accessible-name and heading-order issues that were corrected. The second measurement predates a small underline change and final examples. Recheck field performance after authorized deployment. Performance scores fluctuate. No dependency added to production.

## Reproducible compression checks

Run node tests/flows.cjs with TEST_URL and synthetic fixtures prepared by tests/fixtures.py. Seed 42 generates noisy 840 × 620 JPEG data in the browser. The photo path exported 79,833 of 639,656 bytes under 80 KB. Strong PDF compression exported 187,902 of 640,888 bytes. The PDF reopened with both pages. Byte savings on a noise pattern cannot predict certificate readability. Inspect fine text, barcode and seals manually.