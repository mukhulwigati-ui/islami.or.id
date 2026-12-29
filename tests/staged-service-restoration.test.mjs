import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = path => readFileSync(new URL("../"+path, import.meta.url),"utf8");
test("public donor views are aggregate-only and do not activate financial actions", () => {
  const home = src("app/page.tsx"), programs = src("app/api/programs/route.ts"), campaign = src("app/api/campaign/[slug]/route.ts");
  for (const s of [home, programs, campaign]) assert.doesNotMatch(s,/donorName/);
  assert.match(programs,/totalDonorsCount = combinedDonors.length/);
  assert.doesNotMatch(programs,/donors: combinedDonors/);
  assert.match(campaign,/"donorsCount": count\(/);
  const details = src("components/CampaignDetailClient.tsx");
  assert.match(details,/DONATION_CLIENT_AVAILABLE = false/);
  assert.match(details,/if \(!DONATION_CLIENT_AVAILABLE\) return;/);
  assert.doesNotMatch(details,/program\.donors\b|donor\.name|donor\.amount/);
  assert.match(details,/menjaga privasi/);
  for (const component of ["Hero", "NotificationDropdown"]) assert.doesNotMatch(src("components/"+component+".tsx"),/createBrowserClient|signInWithOAuth|supabase\.auth/);
});
