# Structured data checks

The static audit counted 147 blocks across 81 URLs.

Type|Count|Source or check
---|---|---
WebSite|1|Homepage site identity
Organization|1|Project name and icon only
WebApplication|52|Directory name, URL, processing description and zero-price offer
BreadcrumbList|74|Ordered links with an absolute site URL
Article|15|Guide headline, project byline, publication and modification dates
CollectionPage|4|Tool, student, guide and topic collections

The script parses JSON-LD with JSON.parse, checks schema.org context and type and a subset of required project fields. Chrome independently checks tool URLs against canonicals. Image sitemap entries point only to synthetic demonstrations. No invented stars, credentials, reviews or institutional ties. Local checks do not establish rich-result eligibility. After release, inspect a guide, tool and breadcrumb using a public schema validator and search console URL inspection. Correct problems in components/Public.tsx or the corresponding page.