# Student Tools architecture

Student Tools are client-side React workspaces under /student-tools. A selected File stays in component memory. Magic-byte inspection, pixel guards, Canvas, PDF.js and pdf-lib produce a separate Blob. A result is reopened and measured before download.

Workspace owns cancellation, stale-result cleanup, per-file edits, undo history, previews, output status and the Hindi dictionary. Kit adds a sequential queue, settings JSON and a ZIP containing passing outputs only. Server PDF tools remain separate and use the configured FastAPI API.
