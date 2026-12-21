# Testing report

- TypeScript and production build passed. Next generated 85 routes.
- Backend pytest passed 240 tests.
- Processor verification passed 23, skipped 9 optional converters, failed 0.
- Existing editor Chrome regression passed all 206 browser faces.
- Image browser suite passed 16 cases, including EXIF, oversized-header, shadow-edge and already-within-target checks.
- Public crawl checked 77 sitemap pages, 140 JSON-LD blocks, canonicals, redirects, robots, orphan links and real 404s with no remaining issues.
- Mobile and axe suite checked ten student pages across 12 widths with no overflow or axe violations.
- Student flow suite passed 23 checks including Hindi, deep links, local image output, offline processing, ink crop, passport, checker fix, print sheet, scanner, PDF inspection, kit ZIP filtering, OCR, privacy storage and request interception.
- The focused PDF regression passed with a synthetic 4.28 MB three-page scan. Strong compression produced 167,563 bytes (167.56 KB) for an under-200 KB target.

Synthetic files only were used. Firefox and WebKit binaries were unavailable. A cryptographically signed PDF and physical printer were not tested.
