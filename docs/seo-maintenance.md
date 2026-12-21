# Content maintenance

From frontend run npm run build and npm run seo:review. The latter uses public reference requests. Check .next/review-queue.json before rebuilding. Reports are temporary and each run replaces them. The file includes the public URL inventory, declared publication and modification dates, archived source, last known verification and next review. Null dates are unknown. Do not fill gaps with the current build date.

scripts/review.cjs compares checked-in SHA-256 fingerprints with capability code, catalogue, guides, interface, screenshots and example settings. Missing, changed or overdue archived presets raise a review item. The current single preset is Railway ALP CEN 01/2026, labelled archived. Its source-check date of 21 December 2026 is inherited from [the project record](exam-preset-verification.md). The independent HTTPS check failed certificate validation. Do not rely on it for an active cycle. Recheck the official notice and amendments with a trusted connection. Its scheduled review is 21 January 2027 or earlier on change.

## Review procedure

1. Fix build errors first. Compare duplicate content, public metadata and redirects with the intended target. Read external warnings even when the build passed. A timeout alone does not show deletion.
2. Check official notice, page, cycle, amendment dates, units, strict versus inclusive language and live camera instructions. Keep examples archived until independently confirmed. Record the verification source and actual check date separately from a changed article.
3. Run the student, mobile and flow checks. For interface changes set TEST_URL to the local server then run node scripts/demo.cjs. Compare both generated images to the current page. The generator uses a solid synthetic PNG and an empty kit. Never capture private documents.
4. Review article dates in the guide template and sitemap. This release shares the date of the original guide commit. Before changing a single guide later, store its individual dates alongside the guide and use those values in schema, byline and sitemap. Keep unchanged publication dates.
5. After editorial comparison, run node scripts/review.cjs --record to accept the reviewed files. Inspect the fingerprint diff. This does not verify facts or refresh dates. Do not run --record automatically in CI.
6. Each month load equivalent exports into the offline dashboard. Add falling pages, low CTR cohorts and multiple destinations to the table below. Inspect intent, controls, mobile usability and completion before rewriting. Weekly, check release and notice changes. After deployments compare live headers and canonical selection.

Item|Evidence|Decision|Owner
---|---|---|---
Railway archive|Untrusted certificate in local verification|Recheck with authority before reuse|Content reviewer
Hosting aliases|No deployment changes authorized|Inspect host redirects and privacy|Domain owner
Search demand|No exports supplied|Import privately after verification|Analytics owner
Browser coverage|Chrome simulations only|Check physical phones and printed size|QA
