# ChangeKaro local audit • 21 December 2026

Work was applied directly in D:\pdf-platform and remains local. No publication, real-user tracking, external submission, marketing spend or outreach occurred. The existing remote site was read only. The baseline Git revision was 231e945. The local production server used synthetic inputs. No conclusion about Google or Bing rankings, traffic or citation frequency can be drawn.

## Requirement register

Section | Status | Evidence and boundary
---|---|---
36 Organic growth | IMPLEMENTED BUT UNVERIFIED | Local system, [roadmap](90-day-growth-roadmap.md) and tests exist. Organic outcomes require longitudinal data.
37 Keyword research | COMPLETED AND TESTED | [24 mappings](keyword-page-mapping.md) cover all 18 requested seeds. Targets checked against generated URLs. [Sources](keyword-research.md) separate observed wording from hypotheses. Positions unknown.
38 Competitors | PARTIALLY COMPLETED | [Comparison](competitor-analysis.md) and [gaps](content-gap-analysis.md) cover the named suites and Indian examples. Canva blocked automated access. Equivalent competitor mobile timings, actual file handling and full accessibility require further measurement.
39 Topical authority | COMPLETED AND TESTED | [15 subjects](topical-authority.md) within one hub, 15 guides and 52 tool pages in a connected graph.
40 On-page work | COMPLETED AND TESTED | Titles, descriptions, H1 counts, responsive examples, steps, kit table, troubleshooting and attribution in generated public HTML. The guide dates match this project release. Search snippets can differ.
41 Technical SEO | PARTIALLY COMPLETED | [Build and live checks](advanced-technical-seo.md) passed locally. One external reference warning. Public hostname consolidation, CDN and selected canonical need deployment access.
42 Performance | PARTIALLY COMPLETED | Eight [local mobile measurements](advanced-technical-seo.md) scored 95–99 for performance in the second run. No field INP, low-memory phone evidence or cross-browser equivalence. Lighthouse simulated one page at a time.
43 Click appearance | IMPLEMENTED BUT UNVERIFIED | Metadata, social images, breadcrumb markup and revised labels tested. Actual CTR and search appearance remain unknown.
44 Internal links | COMPLETED AND TESTED | [Graph audit](internal-linking-report.md) reached all 81 pages. Negative fixture caught the orphan case.
45 Trust | PARTIALLY COMPLETED | Existing About, issue tracker, privacy, terms and processing explanations remain. Synthetic demos and verified exports added. Railway archive certificate unverified. No private ownership claims added.
46 Visual search | COMPLETED AND TESTED | Two original synthetic views, two responsive sizes in AVIF and WebP, explicit dimensions, lazy loading, social PNG and image sitemap. Search indexing unverified.
47 AI discovery | IMPLEMENTED BUT UNVERIFIED | [Visible answers and feeds](ai-search-readiness.md) available locally. [Structured data checks](structured-data-report.md) passed. No proof of retrieval or attribution.
48 Language and audience | COMPLETED AND TESTED | English indexed pages and Hindi student controls. Hindi/English switching tested in Chrome. Indian task evidence in [research](keyword-research.md). No incomplete locale pages or redirects.
49 Ethical promotion | COMPLETED AND TESTED | [Plan, drafts and tracker](backlink-strategy.md), downloadable CSV, tested JSON, printable calculator and reproducible benchmarks. External distribution and video publication excluded.
50 Reporting | COMPLETED AND TESTED | [Offline dashboard](../reports-local/index.html) and [import guide](search-performance.md). Unit and browser tests cover CSV parsing, weighted metrics, position bands, overlap, changes, filter, clearing, escaping and no network requests. No private exports supplied.
51 Health checker | COMPLETED AND TESTED | npm run build rejected deliberate fixture regressions. Real build passed. npm run seo:live exercised Chrome, canonical parameters, redirects and 404 status.
52 Maintenance | COMPLETED AND TESTED | [Review procedure](seo-maintenance.md), file fingerprints and date inventory. npm run seo:review produced one warning for the railway certificate. Performance decline requires comparable exports.
53 Conversion | PARTIALLY COMPLETED | 25 synthetic journey checks include local processing, cancellation paths where exercised, downloads, failed file exclusion, language, OCR and privacy. No production conversion data or full deployment-specific server suite.
54 Roadmap | COMPLETED AND TESTED | [90-day plan](90-day-growth-roadmap.md) includes each requested interval, evidence and owner steps. No projected positions.
55 Delivery | COMPLETED AND TESTED | All 13 requested documents present. Build, TypeScript, intentional failures, Chrome suite and document links checked.

## Test record

Command in frontend | Actual observation
---|---
npm run build | 81 indexable URLs, 147 JSON-LD blocks, zero static critical issues. Negative fixture rejected.
npm run typecheck | TypeScript completed without errors.
npm run seo:live | 81 pages at mobile width, 84 internal paths including assets and 147 schema blocks. Public suite ended with an empty issue list.
node --test tests/student.test.mjs | 7 passing tests
node tests/image.cjs | 16 passing image checks
node tests/mobile.cjs | 120 width checks and 10 automated accessibility scans without reported issues in Chrome. Firefox and WebKit binaries were absent.
node tests/flows.cjs | Final 25 checks passed. For the synthetic mixed PDF, Balanced missed the kit cap. The downloadable example now selects Strong. ZIP contained 49,897 B photo, 11,547 B signature and 187,902 B PDF with both pages readable by the PDF parser. Never infer visual quality from parsing alone.
npm run test:report | Calculation suite and local-file Chrome exercise passed without outbound requests.
npm run seo:review | GitHub issues link reachable. Railway archive HTTPS certificate was untrusted in this environment. Verification was not bypassed.

## Outstanding items

* BLOCKED — Independent railway archive check, automated Canva inspection, field performance, ranking and AI citation measurements. Do not infer a broken source solely from the trust failure.
* OWNER ACTION REQUIRED — Approve any future release or outreach, confirm the public domain and host aliases, verify properties and supply real private exports for analysis. Production data collection is optional. Keep all exported data outside source control.

Reports in frontend/.next are disposable. The measurement table and these results preserve the tested observations. The local route /topics is a useful entry point for reviewing the changes.