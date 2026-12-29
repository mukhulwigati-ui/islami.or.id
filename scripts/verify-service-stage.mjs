/**
 * Run in the Cloudflare build workspace AFTER the legacy migration patch
 * and BEFORE compilation. Never print configuration values or credentials.
 *
 * Public release: node scripts/verify-service-stage.mjs --public
 * Stage review:   node scripts/verify-service-stage.mjs --identity
 *
 * Identity's optional --restore-reviewed-sources only restores precisely
 * reviewed git-tracked entrypoint files from HEAD in the ephemeral build
 * workspace. It requires an explicitly configured identity-only stage.
 * Financial, fundraiser and legacy data handlers remain blocked.
 */
import { readFileSync, existsSync, writeFileSync, unlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { getIdentityConfig } from "../lib/identity-config.mjs";

const args = new Set(process.argv.slice(2));
const identity = args.has("--identity");
const publicMode = !identity;
const prepare = args.has("--prepare-legacy-adapter");
const restore = args.has("--restore-reviewed-sources");
const fail = (message) => { console.error("ISLAMI stage verification failed:",message); process.exit(1); };
if (identity && args.has("--public") || prepare && restore) fail("choose exactly one supported mode/action");
if (identity && !getIdentityConfig()) fail("verified identity stage configuration missing or invalid");
if (publicMode && process.env.ISLAMI_PROFILE_DISPLAY_ENABLED === "true") fail("public build must not enable profile display");
if (publicMode && process.env.ISLAMI_ACCOUNT_STAGE === "identity-only") fail("public build must not enable identity stage");
if (identity && (process.env.ISLAMI_IDENTITY_SIGNUP_ENABLED === "true" || process.env.ISLAMI_IDENTITY_GOOGLE_ENABLED === "true")) fail("signup and Google are not approved for this audited build");

const sensitiveRoutes = ["donate","donation/status","payments/casaku/status","payments/casaku/webhook","payments/casaku/reconcile","fundraiser/register","fundraiser/stats","fundraiser/sync","fundraiser/withdraw","webhook/fundraiser","views"].map(x=>"app/api/"+x+"/route.ts");
const restrictedPages = ["donasi-saya","kuitansi","pengaturan","favorit","notifikasi","referral","donation/success","donation/error","pay-qris/[orderId]"].map(x=>"app/"+x+"/page.tsx");
const identityPaths = [
  "middleware.ts", "lib/request-policy.ts", "lib/service-availability.ts", "lib/identity-config.mjs", "app/login/page.tsx", "app/akun/page.tsx",
  "app/auth/callback/route.ts", "components/IdentityOnlyLogin.tsx",
  "components/IdentitySignOut.tsx", "components/RestrictedServicePage.tsx",
  "components/AccountHub.tsx", "components/AccountAvatar.tsx", "lib/account-avatar.mjs", "components/AccountProfileEditor.tsx", "lib/profile-display.mjs", "app/api/account/display-name/route.ts",
  "components/Hero.tsx", "components/CampaignDetailClient.tsx", "components/NotificationDropdown.tsx",
  "app/api/programs/route.ts", "app/api/campaign/[slug]/route.ts", "app/page.tsx",
  "app/program/page.tsx", "components/Campaign.tsx", "lib/public-donation-summary.mjs",
  ...sensitiveRoutes, ...restrictedPages,
];
const root = execFileSync("git", ["rev-parse","--show-toplevel"], {encoding:"utf8"}).trim();
function reviewedFile(path) {
  return execFileSync("git",["show","HEAD:"+path],{cwd:root,maxBuffer:1024*1024});
}
if (prepare) {
  // Old external patch asserts exact historical source anchors. Restore only
  // those anchors inside an ephemeral adapter workspace; never compile/deploy
  // before the mandatory post-adapter restore and verification.
  const base = "de46f4058870c566134bbf6a9c6f4f316e06ae0c";
  try { execFileSync("git", ["cat-file", "-e", base + "^{commit}"], {cwd:root,stdio:"ignore"}); }
  catch { fail("approved legacy base missing; fetch exact base commit before prepare"); }
  const paths = [
    "middleware.ts", "app/login/page.tsx", "app/akun/page.tsx",
    "app/auth/callback/route.ts", "app/donasi-saya/page.tsx",
    "app/kuitansi/page.tsx", "app/notifikasi/page.tsx",
    "app/pengaturan/page.tsx", "app/referral/page.tsx",
    "components/Hero.tsx", "components/CampaignDetailClient.tsx",
    "components/NotificationDropdown.tsx",
  ];
  const sources = paths.map(path => ({
    path, bytes: execFileSync("git", ["show", base + ":" + path], {cwd:root,maxBuffer:2*1024*1024}),
  }));
  for (const {path,bytes} of sources) writeFileSync(join(root,path),bytes);
  console.log("Legacy adapter anchors prepared. Mandatory reviewed-source restore before compilation.");
  process.exit(0);
}
if (restore) {
  // Verify all reviewed files exist in the exact current commit before writes.
  const sources = identityPaths.map(path=>({path,bytes:reviewedFile(path)}));
  const gate = sources.find(x=>x.path==="lib/service-availability.ts").bytes.toString();
  if (!gate.includes('case "fundraiser":') || !gate.includes('return false;')) fail("reviewed closed service gate not found");
  for (const {path,bytes} of sources) {
    const target = join(root,path);
    if (!existsSync(dirname(target))) fail("required reviewed directory missing: "+path);
    writeFileSync(target,bytes);
    // A legacy patch may create page.ts beside a reviewed page.tsx. Only
    // remove that generated duplicate if Git confirms it is NOT in HEAD.
    if (path.endsWith(".tsx")) {
      const alternate = path.slice(0,-1);
      const alternateTarget = join(root,alternate);
      if (existsSync(alternateTarget)) {
        let tracked = false;
        try { reviewedFile(alternate); tracked = true; } catch {}
        if (tracked) fail("unexpected tracked duplicate: "+alternate);
        unlinkSync(alternateTarget);
      }
    }
  }
}

for (const path of identityPaths) {
  const target = join(root,path);
  if (!existsSync(target)) fail("reviewed entrypoint missing: "+path);
  if (!readFileSync(target).equals(reviewedFile(path))) fail("adapter changed reviewed entrypoint: "+path);
}
for (const path of sensitiveRoutes) {
  const src=readFileSync(join(root,path),"utf8");
  if (!src.includes("return deniedServiceResponse(") || /import.*legacy-handler|\.from\(|fetch\(/.test(src)) fail("unsafe API entrypoint: "+path);
}
for (const path of restrictedPages) {
  const src=readFileSync(join(root,path),"utf8");
  if (!src.includes("RestrictedServicePage") || /legacy-page|createBrowserClient|\.from\(/.test(src)) fail("unsafe data page: "+path);
}
console.log(identity ? "ISLAMI identity-only source gates verified (financial services closed)" : "ISLAMI public-only source gates verified");
