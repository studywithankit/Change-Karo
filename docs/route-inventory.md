# Existing route inventory

Audit of 80b98eb. Rows use the following common findings. All page routes returned public, indexable HTML by design. Canonical inherited / even on child pages. No structured data. Generic tools have route metadata and responsive upload components, backend latency and file size costs, no dedicated keyboard test, and need clear privacy and constraint text. Information pages used inherited metadata and responsive static text. Full editors need keyboard and zoom checks and lazy render work. Mobile layout indicates implementation intent, not device certification. Processor results are synthetic, not a guarantee about production.

| URL | Function | Baseline evidence | Rendering and mobile | Data and risks | Recommended change |
|---|---|---|---|---|---|
| / | PDF directory and merge intake | built | static, responsive | no document transfer on page | unique metadata and student links |
| /tools | PDF inventory | built | static, responsive | no document transfer on page | unique metadata and student links |
| /about | Service overview | built | static, responsive | no document transfer on page | unique metadata and student links |
| /help | Help | built | static, responsive | no document transfer on page | unique metadata and student links |
| /contact | Feedback | built | static, responsive | no document transfer on page | unique metadata and student links |
| /terms | Rules | built | static, responsive | no document transfer on page | unique metadata and student links |
| /privacy | Data handling | built | static, responsive | no document transfer on page | unique metadata and student links |
| /pdf-editor | Full editor alias | alias | dynamic, zoom controls | server + local edits | canonical to edit-pdf |
| /merge-pdf | Combine multiple PDFs into one document. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /split-pdf | Separate pages or ranges into new files. | processor passed | static, responsive | browser memory, canvas cost | explain limits and add related guides |
| /remove-pages | Delete pages you do not need. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /extract-pages | Pull selected pages into a new PDF. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /organize-pdf | Reorder, rotate, duplicate and delete pages. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /compress-pdf | Reduce file size with real compression. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /repair-pdf | Attempt to recover a damaged document. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /ocr-pdf | Make scanned pages searchable. | processor skipped | static, responsive | server uploads | explain limits and add related guides |
| /jpg-to-pdf | Turn images into a PDF document. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /word-to-pdf | Convert DOC and DOCX files to PDF. | processor skipped | static, responsive | server uploads | explain limits and add related guides |
| /excel-to-pdf | Convert spreadsheets into PDF. | processor skipped | static, responsive | server uploads | explain limits and add related guides |
| /powerpoint-to-pdf | Convert slides into PDF. | processor skipped | static, responsive | server uploads | explain limits and add related guides |
| /html-to-pdf | Convert HTML files to PDF. | missing reportlab | static, responsive | server uploads | explain limits and add related guides |
| /pdf-to-jpg | Export each page as an image. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /pdf-to-word | Convert selectable-text PDFs to DOCX. | processor skipped | static, responsive | server uploads | explain limits and add related guides |
| /pdf-to-excel | Extract tables into a spreadsheet. | processor skipped | static, responsive | server uploads | explain limits and add related guides |
| /pdf-to-powerpoint | Turn pages into slides. | processor skipped | static, responsive | server uploads | explain limits and add related guides |
| /pdf-to-pdfa | Create an archival PDF/A file. | processor skipped | static, responsive | server uploads | explain limits and add related guides |
| /rotate-pdf | Rotate all or selected pages. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /page-numbers | Add numbering with position options. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /watermark-pdf | Stamp text or an image on pages. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /crop-pdf | Trim page margins. | processor passed | static, responsive | browser memory, canvas cost | explain limits and add related guides |
| /edit-pdf | Insert text, images, shapes and annotations. | processor passed | static, zoom controls | server + local edits | explain limits and add related guides |
| /pdf-forms | Detect and fill existing form fields. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /protect-pdf | Encrypt a PDF with a password. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /unlock-pdf | Remove restrictions with the right password. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /sign-pdf | Place a visual signature on a document. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /redact-pdf | Permanently remove sensitive content. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /compare-pdf | Show text added or removed between versions. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /ai-summarizer | Summarise long documents into key points. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /translate-pdf | Translate document text between languages. | processor skipped | static, responsive | server + translation provider | explain limits and add related guides |
| /pdf-to-markdown | Extract structured Markdown from a PDF. | processor passed | static, responsive | server uploads | explain limits and add related guides |
| /tools/[slug] | Duplicate legacy tools | temporary redirect | dynamic | no files | permanent redirect |
| /robots.txt, /sitemap.xml, /icon.svg | crawler and icon assets | built | static | public only | stable dates and complete canonical inventory |
| /api/* on FastAPI | rendering, jobs, downloads | service endpoints | dynamic | private inputs and results | exclude from indexing and caching |