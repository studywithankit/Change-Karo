# SEO implementation

Public pages are statically rendered where possible. They have unique metadata, absolute canonicals, Open Graph and Twitter cards, one visible H1, breadcrumbs, JSON-LD where appropriate and ordinary internal links. /sitemap.xml is generated from the stable directory and guide registry. /robots.txt permits public pages and excludes API and storage paths. Legacy /tools/[slug] routes permanently redirect.

Query settings are not sitemap entries. Verification fields are environment variables. Submit the production sitemap manually after deployment and inspect Search Console coverage.
