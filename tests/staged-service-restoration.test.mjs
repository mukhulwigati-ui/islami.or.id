import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = path => readFileSync(new URL("../"+path, import.meta.url),"utf8");
test("public donor views are aggregate-only and do not activate financial actions", () => {
  const home = src("app/page.tsx"), programs = src("app/api/programs/route.ts"), campaign = src("app/api/campaign/[slug]/route.ts");
  for (const s of [home, programs, campaign]) assert.doesNotMatch(s,/donorName/);
  assert.match(programs,/totalDonorsCount = combinedDonors.length/);
  assert.doesNotMatch(programs,/donors: combinedDonors/);
  assert.match(campaign,/"donorsCount": select\(/);
  const details = src("components/CampaignDetailClient.tsx");
  assert.match(details,/DONATION_CLIENT_AVAILABLE = false/);
  assert.match(details,/if \(!DONATION_CLIENT_AVAILABLE\) return;/);
  assert.doesNotMatch(details,/program\.donors\b|donor\.name|donor\.amount/);
  assert.match(details,/menjaga privasi/);
  for (const component of ["Hero", "NotificationDropdown"]) assert.doesNotMatch(src("components/"+component+".tsx"),/createBrowserClient|signInWithOAuth|supabase\.auth/);
});

import { classifyRequest } from "../lib/request-policy.ts";
import { getIdentityConfig } from "../lib/service-availability.ts";
test("all request methods and route surfaces fail closed in both credential states", () => {
  for (const env of [{}, {ISLAMI_ACCOUNT_STAGE:"identity-only",NEXT_PUBLIC_SUPABASE_URL:"https://vnneqinjvfxqkukvcyzm.supabase.co",NEXT_PUBLIC_SUPABASE_ANON_KEY:"sb_publishable_fixture"}]) {
    assert.equal(Boolean(getIdentityConfig(env)), env.ISLAMI_ACCOUNT_STAGE === "identity-only");
    for (const method of ["GET","HEAD"]) {
      for (const route of ["/","/program","/campaign/a-program","/news/a-article","/news/invalid%20slug","/sitemap.xml","/robots.txt","/api/programs","/api/news","/api/search","/api/news/a","/api/campaign/a","/images/banner.png","/_next/static/chunks/a.js","/sw.js"]) assert.equal(classifyRequest(route,method),"public",route);
      for (const route of ["/admin","/dashboard","/studio","/studio/x.js","/profile","/register","/checkout","/payment","/thank-you","/fundraiser","/akun/other","/auth/other","/login/other","/api/donate","/api/unknown","/api/unknown.js","/api/news/a/b","/api/news/a%2fb","/api/../admin"]) assert.equal(classifyRequest(route,method),"deny",route);
      assert.equal(classifyRequest("/missing-fixture",method),"not-found");
      assert.equal(classifyRequest("/manifest.webmanifest",method),"public");
      assert.equal(classifyRequest("/login",method),"identity-entry");
      assert.equal(classifyRequest("/auth/callback",method),"identity-entry");
      assert.equal(classifyRequest("/akun",method),"identity-account");
      assert.equal(classifyRequest("/donasi-saya",method),"maintenance-page");
    }
    for (const method of ["POST","PUT","PATCH","DELETE","OPTIONS"]) for (const route of ["/","/api/programs","/api/news/a","/auth/callback","/akun","/login","/studio"]) assert.equal(classifyRequest(route,method),"deny");
  }
  const middleware = src("middleware.ts");
  assert.match(middleware,/classifyRequest\(pathname, request.method\)/);
  assert.match(middleware,/policy === "deny"[\s\S]*?status: 503/);
  assert.match(middleware,/matcher: \["\/:path\*"\]/);
});

// AdSense ownership proof is a static text file only; it does not grant
// access to any private route or load advertising in fundraising pages.
test("AdSense proof is public only by exact read-only path", () => {
  assert.equal(src("public/ads.txt"), "google.com, pub-3697384512477626, DIRECT, f08c47fec0942fa0\n");
  for (const method of ["GET", "HEAD"]) {
    assert.equal(classifyRequest("/ads.txt", method), "public");
    assert.equal(classifyRequest("/ads.txt/other", method), "not-found");
    assert.equal(classifyRequest("/api/ads.txt", method), "deny");
  }
  for (const method of ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) assert.equal(classifyRequest("/ads.txt", method), "deny");
  assert.doesNotMatch(src("app/layout.tsx"), /pagead2\.googlesyndication\.com|adsbygoogle/);
});
