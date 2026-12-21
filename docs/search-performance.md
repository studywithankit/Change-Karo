# Private reporting guide

Open [the dashboard](../reports-local/index.html) from disk. There is no server, login, telemetry or saved import. The page blocks network connections, displays imported labels as text and clears data on Clear or reload. Keep exports outside this repository and any synced public folder. No operational report data ships with the project.

1. Export a Search Console table as CSV. Select Queries, Pages, Devices, Countries or Dates one at a time. Each is a distinct aggregation. Use a dated totals export for headline totals where possible. Filtered or truncated rows can undercount the property.
2. Provide English headers for Clicks, Impressions and optional Position. Top queries, Top pages, Query, Page, Device, Country and Date are supported. Use ISO dates, decimal points, quoted thousands and UTF-8. Comma, semicolon and tab separators work. Controls are disabled for unavailable dimensions.
3. Use a matching previous file and equivalent date ranges for gains and losses. Date controls trim only the current export. Country, device and page filters apply to both. Compare impressions for shared page keys. Missing rows are not treated as zero.
4. Query plus Page together enables review of multiple landing pages. Distinct intents or sitelinks can be appropriate. Separate exports cannot establish a query-page association. Review high-impression queries with low CTR using a threshold appropriate to the cohort. The default 2% is adjustable, not an industry benchmark.
5. For identifiable AI traffic import Source and Sessions, or named referrer and visits columns. Matches cover named domains only. Direct or unlabelled traffic cannot be assigned to an AI service.

CTR is total clicks divided by total impressions. Average position is weighted by impressions with a known positive position. Query groups use upper bounds 1, 3, 10, 20, 50, 100, beyond 100 and unknown. An average of 10.5 is in the 11–20 review band. It does not mean a particular search showed position 11.

## Title experiment queue

Keep a change log by page, dates, country, device and query group. Compare similar periods without simultaneous layout changes. Review 11–20 first, then positions 4–10. Record sample size, average position movement and any seasonal shifts before interpreting CTR. If clicks rise but completion falls, investigate mismatched intent.

Page|Previous label|Implemented title before brand
---|---|---
Photo resizer|Photo resizer|Resize a form photo to 20–50 KB
Signature resizer|Signature resizer|Resize a signature to 10–20 KB
PDF size controller|PDF size controller|Compress a PDF to a 200 KB target
Application kit|Application kit|Prepare photos, signatures and PDFs together

These are local variations checked for title uniqueness. No live A/B test or actual query data exists here. Run npm run test:report from frontend for synthetic calculation and file-only Chrome tests. Empty dashboards show no demonstration data.