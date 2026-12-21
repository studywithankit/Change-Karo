# Release checklist

## Implemented

Student hub and nine primary tools, local image and PDF engines, OCR reader, Hindi toggle, application kit, checker, passport editor, print sheet, scanner, shareable size settings, PWA shell, public directory, guides, metadata, JSON-LD, sitemap, robots, llms.txt, privacy copy and browser tests.

## Before deployment

1. PowerShell, D:\pdf-platform\frontend: npm.cmd run typecheck
2. PowerShell, D:\pdf-platform\frontend: npm.cmd run build
3. PowerShell, D:\pdf-platform\frontend: npm.cmd run test:editor
4. PowerShell, D:\pdf-platform\frontend: node tests/student.test.mjs
5. PowerShell, D:\pdf-platform\frontend: node tests/image.cjs
6. PowerShell, D:\pdf-platform\backend: .venv\Scripts\python -m pytest -q
7. PowerShell, D:\pdf-platform\backend: .venv\Scripts\python scripts\verify_processors.py

Set NEXT_PUBLIC_SITE_URL, NEXT_PUBLIC_API_URL, CORS origins, verification tokens and production cleanup settings. Check server storage permissions, HTTPS, upload limits, job retention and logs. Run a real mobile browser, screen-reader, printer and signed-PDF review.

## Rollback

Stop the new deployment, redeploy the previously approved artifact or restore the previous release in the hosting dashboard. Keep the current working tree and generated reports for diagnosis. Do not delete storage blindly. Revoke or rotate any credentials exposed by logs or deployment configuration.

## Limitations

No search ranking, AI recommendation, government acceptance or unlimited-free-hosting guarantee is made. Optional Office, OCR server, translation and PDF/A processors remain dependency or deployment dependent.
