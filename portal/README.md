# Portal berita ISLAMI

The dedicated, read-only editorial Worker is deliberately independent of the
Next.js donation and account application. Its sole hostname is
`https://berita.islami.or.id`, and its only allowed methods are GET and HEAD.
There are no bindings, API tokens, account access, cookies, payments, arbitrary
URLs, CORS, or mutations. It does not query the Sanity `laporan` or donor and
transaction document types.

## Public content

The Worker uses the existing public Sanity project `xqggeww8`, dataset
`production`, published perspective, with a fixed query over `news` documents
and explicit editorial categories:

- category slug `berita` → /berita
- category slug `artikel` → /artikel
- category slug `laporan` → /laporan (Laporan Umum)

At implementation, only Berita and Artikel existed. To publish a report later,
editors must explicitly choose the public Laporan news category when creating
and publishing an editorial `news` document, after removing confidential
details and confirming the content is suitable for the public. No direct
transaction or program report data is imported or shown automatically. The
empty public-report page states that no report has been published and remains
noindex until genuine editorial reports arrive. No new category or report was
created by this implementation.

The visual masthead uses the official ISLAMI logo from the existing main-site
asset, with a verified lightweight image-optimizer rendition and original PNG
fallback. The search form submits only a same-host GET to `/cari?q=…` and
queries the same published editorial selector with bounded, parameterized
search terms. Search responses are noindex, no-store and excluded from the
sitemap; no private or financial content, external search service, scripts, or
user credentials are involved. A light-gray global footer uses the same
official logo with verified existing main-site pages for contact, privacy,
terms, support and site map; portal section and public main-site service
shortcuts; and an official contact-page link rather than unverified social,
affiliation or accreditation claims. The footer introduces no scripts or
new external dependency.

The home and section index pages are the unique canonical portal pages.
Article detail at `/news/:slug` is rendered in full from the published news
document with a responsive reading column, genuine WIB publication time,
actual editorial excerpt (or visibly labeled opening-content snippet),
official publication identity, image/caption, and an optional public-only
sidebar of same-category and recent other news. The related query is optional
and fail-soft; its absence does not interrupt a published article. Native
sharing links send only the public canonical article title/link when a reader
chooses to use them. A readonly copyable URL field works without scripts.
No fabricated author, rankings, comments, external assets or third-party
tracking is introduced. The portal is now the authoritative editorial site. Article canonical, Open
Graph, social shares, Article/Breadcrumb JSON-LD and sitemap entries point to
`https://berita.islami.or.id/news/:slug`. The portal sitemap contains its
homepage, populated public sections and unique published article details,
using bounded batches of up to 200 records (1,800 articles max, failing with
503 instead of silently omitting records if exceeded). Empty sections and
private/search URLs stay excluded. Main site `/news` and `/news/:slug`
respond with HTTP 308 to the portal (no query parameters forwarded), accepting
only validated single-segment slugs. Unknown articles return 404 at the
destination. Old inbound links remain usable; no main donation URLs migrate.
Embedded non-block content is not executed. Sanity publishes without deploying the
Worker again (normal CDN/cache delay may apply).

## Test locally, no Cloudflare writes

```sh
node --check portal/worker.mjs
node --test portal/worker.test.mjs tests/seo-and-zakat.test.mjs tests/mobile-navigation.test.mjs tests/editorial-migration.test.mjs
```

Run with Node 22+; there are no package installs, build scripts, browser
sessions, secrets, or migrations needed. Test fixtures cover routes/host
scope, methods, filtering, sanitization, canonical tags and empty-state
behavior, responsive editorial presentation and parameterized public search. For a live public-feed smoke test without deploying:

```sh
node --input-type=module - <<'JS'
import {handleRequest, PORTAL_ORIGIN} from './portal/worker.mjs';
for (const path of ['/', '/berita','/artikel','/laporan',
  '/news/cara-cek-jadwal-salat-sihat-kemenag','/cari?q=jadwal+salat','/robots.txt','/sitemap.xml',
  '/api/news','/studio']) {
  const response = await handleRequest(new Request(PORTAL_ORIGIN + path));
  console.log(path, response.status);
}
JS
```

## Deploy only when authorized (Cloudflare API)

Reference:
- https://developers.cloudflare.com/workers/configuration/routing/custom-domains/
- https://developers.cloudflare.com/api/resources/workers/subresources/scripts/methods/update/
- https://developers.cloudflare.com/api/resources/workers/subresources/domains/methods/update/

1. Verify the existing ISLAMI zone/account, Free plan and that the exact
   hostname `berita.islami.or.id` belongs to Worker `islami-berita`. Never
   overwrite an unrelated Worker or change domain/DNS assignments. Deploy the
   canonical portal first, verify all old article slugs on it, then allow the
   main application build to deploy; never enable old-host redirects before
   the new-host content is confirmed available.
2. Upload **this reviewed file exactly**, as the ES module `worker.mjs`, via
   Workers multipart upload `PUT /accounts/{account_id}/workers/scripts/islami-berita`.
   Metadata is `{"main_module":"worker.mjs","compatibility_date":"2026-12-29","bindings":[],"observability":{"enabled":true,"head_sampling_rate":0.1,"logs":{"enabled":true,"invocation_logs":true,"head_sampling_rate":0.1},"traces":{"enabled":true,"head_sampling_rate":0.1},"redact_query_string":true}}`.
   In the authenticated Cloudflare connector:
   ```js
   const form = new FormData();
   form.append("metadata",new Blob([JSON.stringify(metadata)],{type:"application/json"}));
   form.append("worker.mjs",new Blob([reviewedSource],{type:"application/javascript+module"}),"worker.mjs");
   await cloudflare.request({method:"PUT",path:`/accounts/${accountId}/workers/scripts/islami-berita`,body:form});
   ```
   Confirm script deployment succeeds. No plan upgrades or subscriptions.
3. Disable workers.dev and preview routing:
   `POST /accounts/{account_id}/workers/scripts/islami-berita/subdomain`
   with `{"enabled":false,"previews_enabled":false}`.
4. Keep the existing custom domain and DNS record unchanged.
5. Verify HTTPS/DNS, the public home and all sections, the existing article on
   both hosts, image CDN, sitemap, robots, expected 404s on `/api/news`,
   `/studio`, `/akun`, etc.; verify POST returns 405 and there are no cookies.
   Only after portal success, deploy the reviewed main-site changes. Verify
   old-host /news and every article /news/:slug gives 308, destination gives
   200 with self-canonical portal URL, and main donation/account guards remain
   unchanged. Verify main sitemap excludes article URLs. Submit portal
   sitemap through its verified Search Console property. Do not request a
   domain-wide Change of Address because only the editorial URLs moved.
6. If a rollback is required, restore main-site routes first, then the
   previous portal canonical behavior. Do not remove either hostname.

The Worker uses only publicly available CDN content and bounded HTTP GETs on data-dependent requests. Cloudflare's free daily Worker request budget
still applies across the account; no paid service or quota circumvention.
