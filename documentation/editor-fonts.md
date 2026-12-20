# ChangeKaro editor fonts

The shared registry is in `frontend/public/editor-fonts/registry.json`. Its stable IDs travel with text operations, watermarks and signatures. Keep old IDs when adding fonts so saved edits remain readable. Both application images need the same registry revision. Docker Compose uses the backend Dockerfile for both API and worker services.

## Sources and licenses

The family directories contain their license texts and attribution. The [Google Fonts repository](https://github.com/google/fonts) supplied the original TrueType files under `ofl/<id>`, except for the following families.

- Ubuntu uses the original TrueType files from [ufl/ubuntu](https://github.com/google/fonts/tree/main/ufl/ubuntu) in the browser and on the server.
- [Satisfy](https://github.com/google/fonts/tree/main/apache/satisfy) and [Roboto Slab](https://github.com/google/fonts/tree/main/apache/robotoslab) ship with Apache 2.0 licenses.
- Liberation Sans, Serif and Mono come from [Debian fonts-liberation2 2.1.5-1](https://deb.debian.org/debian/pool/main/f/fonts-liberation2/). Their bundled copyright files include the SIL Open Font License.

The document choices keep their own names. Liberation Sans, Serif and Mono are alternatives for Arial/Helvetica, Times New Roman and Courier New. Carlito and Caladea are alternatives for Calibri and Cambria.

## Adding a family

1. Verify redistribution, web use and PDF embedding terms. Include attribution, license and the original TTF assets under a new stable ID. Keep each filename URL-safe.
2. Supply matching losslessly compressed WOFF2 files using the same stem. For original TTF delivery set `browserFormat` to `ttf`. Do not add synthetic styles.
3. Add a record in alphabetical order. The keys `400`, `700`, `400i` and `700i` denote regular, bold, italic and bold italic. Variable weights may point to the same file. Include the supported script, language and sample. Set `baseline` to (hhea ascent + signed descent) / (2 × unitsPerEm). When present, use the default opsz axis value for `opticalSize`.
4. Run the checks below. Inspect a PDF with the family sample after changes to font versions, shaping, or PyMuPDF. The renderer uses PyMuPDF's low-level content stream and opacity APIs, so test those paths before widening its version range.

## Deployment and checks

- Install `backend/requirements.txt` in the project Python environment. Non-Docker workers need the sibling `frontend/public/editor-fonts` tree, including TTFs and the registry. No system fonts or runtime font downloads are required for PDF processing.
- Run `npm ci`, `npm run typecheck` and `npm run build` in `frontend`. Make sure the public directory is served. For Docker run `docker compose up --build` from the repository root with the usual project configuration.
- Run `python -m pytest -q` in `backend`. The registry tests render and reopen every variant and check that the selected font was embedded.
- With Chrome installed and both services running locally, run `npm run test:editor` in `frontend`. The test submits generated PDFs to the configured API, so use a local or test deployment. Set `EDITOR_URL` to override the default local frontend URL and optionally point `EDITOR_TEST_OUTPUT` at an existing directory to save screenshots and the downloaded sample.

Text rendering uses one selected face per object. Choose a font covering the text, or use separate objects for scripts without a shared face. Unsupported glyphs cause an explicit export error. The browser sends measured soft breaks, and workers shape each run with HarfBuzz, embed the document's subset and map glyphs back to Unicode. Legacy operations without font metadata retain their existing rendering paths.
