# Privacy and security

Student image, PDF, scanner, print and OCR workflows process selected bytes in browser memory. The service worker caches only the shell, static assets and public student HTML. It does not cache query URLs, API responses, private files or generated blobs. The app exposes controls to clear shell resources and browser editor drafts.

Existing server tools upload files to the configured API. Job responses are marked private, no-store and X-Robots-Tag noindex, nofollow, noarchive. Upload validation, random workspaces, rate limiting and cleanup remain backend responsibilities. Do not upload sensitive documents until the deployment owner verifies retention, logs, CORS and secrets.
