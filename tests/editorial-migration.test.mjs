import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { legacyNewsRedirect, newsArticleUrl, NEWS_PORTAL_URL, PUBLIC_NEWS_SELECTOR, validNewsSlug } from "../lib/portal-links.mjs";

const read = file => readFileSync(new URL("../" + file,import.meta.url),"utf8");
test("legacy editorial links permanently redirect to the fixed canonical portal without private query parameters",()=>{
  for (const slug of [undefined,"cara-cek-jadwal-salat-sihat-kemenag","a-b","X1"]) {
    const r=legacyNewsRedirect(slug);
    assert.equal(r.status,308);
    assert.equal(r.headers.get("location"),slug === undefined ? NEWS_PORTAL_URL+"/" : NEWS_PORTAL_URL+"/news/"+slug.toLowerCase());
    assert.equal(r.headers.get("set-cookie"),null);
    assert.ok(!r.headers.get("location").includes("?"));
  }
  for(const slug of ["","//evil.example","<script>","../x","a/b","a%2Fb","a?key","a#hash","a b","a\\b","x".repeat(152)]) {
    assert.equal(validNewsSlug(slug),false);
    assert.equal(legacyNewsRedirect(slug).status,404);
    assert.equal(legacyNewsRedirect(slug).headers.get("location"),null);
    assert.equal(newsArticleUrl(slug),NEWS_PORTAL_URL);
  }
  for(const path of ["app/news/route.ts","app/news/[slug]/route.ts"]) {
    assert.match(read(path),/legacyNewsRedirect/);
    assert.match(read(path),/export (?:function|const) HEAD/);
  }
  assert.ok(!existsSync(new URL("../app/news/page.tsx",import.meta.url)));
  assert.ok(!existsSync(new URL("../app/news/[slug]/page.tsx",import.meta.url)));
});
test("main sitemap omits migrated editorial URLs; donation and private routes remain intact",()=>{
  const sitemap=read("app/sitemap.ts");
  assert.doesNotMatch(sitemap,/"news"|\/news\//);
  assert.match(sitemap,/campaigns.*Item/);
  assert.match(sitemap,/add\(\x60\/campaign\//);
  const middleware=read("middleware.ts");
  assert.match(middleware,/pathname === "\/news" \|\| request.nextUrl.pathname.startsWith\("\/news\/"\)/);
  assert.match(middleware,/supabase.auth.getUser/);
  assert.match(middleware,/if \(!under\(pathname, "\/akun"\)\) \{/);
  assert.match(middleware,/getIdentityConfig\(\)/);
  assert.match(read("app/donasi-saya/page.tsx"),/RestrictedServicePage/);
});
test("all public editorial navigation uses fixed dedicated portal and matching published selector",()=>{
  const portal=read("portal/worker.mjs");
  assert.ok(portal.includes(PUBLIC_NEWS_SELECTOR));
  for(const name of ["components/News.tsx","app/api/search/route.ts","app/peta-situs/page.tsx"]) {
    assert.match(read(name),/PUBLIC_NEWS_SELECTOR/);
  }
  for(const name of ["components/News.tsx","app/search/page.tsx","app/peta-situs/page.tsx"]) {
    assert.match(read(name),/newsArticleUrl/);
    assert.doesNotMatch(read(name),/href="\/news"|href=\{\x60\/news\//);
  }
  assert.match(read("app/tentang-kami/page.tsx"),/href="https:\/\/berita.islami.or.id\/"/);
});
