import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { PUBLIC_STATIC_PATHS, PRIVATE_PATHS, validSlug, validDate, publicMetadata, privateMetadata } from "../lib/seo.ts";
import { BAZNAS_2026_MONTHLY_NISAB, calculateEstimate, parseNonNegativeRupiah } from "../lib/zakat-estimate.ts";

test("sitemap public paths resolve to real page files; no private URLs", () => {
  for (const path of PUBLIC_STATIC_PATHS) {
    assert.ok(existsSync(new URL("../app" + (path === "/" ? "" : path) + "/page.tsx", import.meta.url)), path);
    assert.ok(!PRIVATE_PATHS.some(privatePath => path === privatePath || path.startsWith(privatePath + "/")));
  }
  assert.ok(PUBLIC_STATIC_PATHS.includes("/kalkulator"));
  assert.ok(!PUBLIC_STATIC_PATHS.includes("/zakat"));
  assert.ok(!PUBLIC_STATIC_PATHS.includes("/news"));
});
test("metadata canonical and noindex remain consistent", () => {
  const meta = publicMetadata("Kalkulator Zakat", "Simulasi", "/kalkulator");
  assert.equal(meta.alternates.canonical, "https://www.islami.or.id/kalkulator");
  assert.equal(meta.openGraph.url, meta.alternates.canonical);
  assert.equal(meta.openGraph.images[0].url, "https://www.islami.or.id/opengraph-image.jpg");
  assert.equal(privateMetadata("Akun").robots.index, false);
  assert.ok(PRIVATE_PATHS.includes("/studio") && PRIVATE_PATHS.includes("/pay-qris") && PRIVATE_PATHS.includes("/thank-you"));
});
test("invalid paths and missing dates cannot pollute sitemap", () => {
  for (const slug of ["", "/", "a/b", "a?x", "a#x", "..", "a%2fb", "a\\b", "bad slug"]) assert.equal(validSlug(slug), null, slug);
  assert.equal(validSlug("zakat-maal"), "zakat-maal");
  assert.equal(validDate("not-a-date"), undefined);
});
test("zakat income estimates use explicit verified period-specific reference", () => {
  assert.equal(BAZNAS_2026_MONTHLY_NISAB, 7640144);
  assert.equal(calculateEstimate({ type: "penghasilan", amount: 10000000, haul: false }), null);
  assert.equal(calculateEstimate({ type: "penghasilan", amount: 10000000, monthlyNisab: BAZNAS_2026_MONTHLY_NISAB, haul: false }).estimate, 250000);
  assert.equal(calculateEstimate({ type: "penghasilan", amount: 7600000, monthlyNisab: BAZNAS_2026_MONTHLY_NISAB, haul: false }).estimate, 0);
});
test("maal and gold estimates require price and haul and reject invalid amounts", () => {
  assert.equal(calculateEstimate({ type: "emas", amount: 100, goldPrice: 2000000, haul: false }), null);
  assert.equal(calculateEstimate({ type: "emas", amount: 100, haul: true }), null);
  assert.equal(calculateEstimate({ type: "emas", amount: 100, goldPrice: 2000000, haul: true }).estimate, 5000000);
  assert.equal(calculateEstimate({ type: "maal", amount: 170000000, goldPrice: 2000000, haul: true }).estimate, 4250000);
  assert.equal(calculateEstimate({ type: "maal", amount: -1, goldPrice: 2000000, haul: true }), null);
  assert.equal(parseNonNegativeRupiah("9.000.000"), 9000000);
  assert.equal(parseNonNegativeRupiah(""), null);
  assert.equal(parseNonNegativeRupiah("999999999999999999999"), null);
});
test("legacy page does not confirm a payment without verification and public display no longer invents counts", () => {
  const thanks = readFileSync(new URL("../app/thank-you/page.tsx", import.meta.url), "utf8");
  assert.ok(thanks.includes("tidak dapat memastikan pembayaran"));
  assert.ok(!thanks.includes("Paid / Success"));
  const programs = readFileSync(new URL("../app/api/programs/route.ts", import.meta.url), "utf8");
  assert.ok(programs.includes("const totalDonorsCount = combinedDonors.length"));
  assert.ok(!programs.includes("donors: combinedDonors"));
  assert.ok(!programs.includes("donorName"));
  assert.ok(!programs.includes("donorPhone"));
});
