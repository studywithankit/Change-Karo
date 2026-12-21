# Performance report

At the local production server after this upgrade, Chrome recorded HTML sizes and script transfer of approximately 203 KB and 193 KB for /, 149 KB and 2 KB for /tools, 37 KB and 24 KB for /compress-pdf, 40 KB and 0 KB for /student-tools, and 35 KB and 2 KB for /student-tools/photo-resizer. DOMContentLoaded varied by warm cache and machine, so these are reproducible local snapshots rather than Core Web Vitals.

Student pages lazy-load PDF.js, Tesseract and the image worker. The PWA warms selected static assets after the first successful visit. No personal blobs are cached.
