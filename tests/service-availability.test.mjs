import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { AUTH_ORIGIN, getIdentityConfig, isServiceAvailable, deniedServiceResponse } from "../lib/service-availability.ts";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const env = {
  NEXT_PUBLIC_SUPABASE_URL: "https://vnneqinjvfxqkukvcyzm.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "sb_publishable_test_only",
  ISLAMI_ACCOUNT_STAGE: "identity-only",
};
const jwt = obj => "header." + Buffer.from(JSON.stringify(obj)).toString("base64url") + ".signature";

test("identity is explicitly opt-in and fails closed on missing or wrong project/public credential", () => {
  assert.equal(getIdentityConfig({}), null);
  assert.equal(getIdentityConfig({ ...env, ISLAMI_ACCOUNT_STAGE: "" }), null);
  assert.equal(getIdentityConfig({ ...env, ISLAMI_ACCOUNT_STAGE: "true" }), null);
  for (const url of ["http://vnneqinjvfxqkukvcyzm.supabase.co", "https://other.supabase.co", "https://vnneqinjvfxqkukvcyzm.supabase.co/path", "https://vnneqinjvfxqkukvcyzm.supabase.co?x=y", "https://example.com@vnneqinjvfxqkukvcyzm.supabase.co"]) {
    assert.equal(getIdentityConfig({ ...env, NEXT_PUBLIC_SUPABASE_URL: url }), null, url);
  }
  for (const key of ["", "sb_secret_test_only", "bad", jwt({ role: "service_role", ref: "vnneqinjvfxqkukvcyzm" }), jwt({ role: "anon", ref: "different" })]) {
    assert.equal(getIdentityConfig({ ...env, NEXT_PUBLIC_SUPABASE_ANON_KEY: key }), null);
  }
  const config = getIdentityConfig(env);
  assert.equal(config.url, env.NEXT_PUBLIC_SUPABASE_URL);
  assert.equal(config.signup, false);
  assert.equal(config.google, false);
  assert.ok(getIdentityConfig({ ...env, NEXT_PUBLIC_SUPABASE_ANON_KEY: jwt({ role: "anon", ref: "vnneqinjvfxqkukvcyzm" }) }));
  assert.equal(getIdentityConfig({ ...env, ISLAMI_IDENTITY_SIGNUP_ENABLED: "true" }).signup, true);
  assert.equal(getIdentityConfig({ ...env, ISLAMI_IDENTITY_GOOGLE_ENABLED: "true" }).google, true);
});

test("identity-only mode cannot activate profile, payment, fundraiser, or counter services via environment", async () => {
  for (const service of ["account-data", "donation", "fundraiser", "view-counter"]) {
    assert.equal(isServiceAvailable(service, env), false);
    assert.equal(isServiceAvailable(service, { ...env, FUNDRAISER_WITHDRAWAL_ENABLED: "true", ISLAMI_ENABLE_DONATIONS: "true" }), false);
    const denied = deniedServiceResponse(service);
    assert.equal(denied.status, 503);
    assert.match(denied.headers.get("cache-control"), /no-store/);
    assert.equal((await denied.json()).success, false);
  }
});

test("all sensitive API entrypoints deny by default before any provider/data access", () => {
  const routes = ["donate", "donation/status", "payments/casaku/status", "payments/casaku/webhook", "payments/casaku/reconcile", "fundraiser/register", "fundraiser/stats", "fundraiser/sync", "fundraiser/withdraw", "webhook/fundraiser", "views"];
  for (const route of routes) {
    const file = read("app/api/" + route + "/route.ts");
    assert.match(file,/return deniedServiceResponse\(/,route);
    assert.doesNotMatch(file,/import.*legacy-handler|createClient|createServerClient|request\.json|request\.text|fetch\(|\.from\(|\.rpc\(/,route);
    assert.ok(existsSync(new URL("../app/api/" + route + "/legacy-handler.ts", import.meta.url)));
  }
});

test("account stage verifies immutable authenticated identity and only separately gated display-name read", () => {
  const login = read("app/login/page.tsx");
  const account = read("app/akun/page.tsx");
  const form = read("components/IdentityOnlyLogin.tsx");
  const callback = read("app/auth/callback/route.ts");
  assert.match(login,/getIdentityConfig\(\)/);
  assert.match(account,/getIdentityConfig\(\)/);
  assert.match(account,/supabase\.auth\.getUser\(\)/);
  assert.match(account,/user\?\.id/);
  assert.match(account,/email_confirmed_at/);
  for (const source of [login, form, callback]) {
    assert.doesNotMatch(source,/\.from\(|\.rpc\(|\.storage\.|\.upsert\(|\.insert\(|\.update\(|user_metadata|app_metadata/);
  }
  assert.match(account,/if \(getProfileDisplayConfig\(\)\) \{[\s\S]*?\.from\("profiles"\)\.select\("name"\)\.eq\("id",user.id\)\.maybeSingle\(\)/);
  assert.doesNotMatch(account,/\.rpc\(|\.storage\.|\.upsert\(|\.insert\(|\.update\(|user_metadata|app_metadata|\.from\("(?!profiles)/);
  assert.equal((account.match(/\.from\(/g)||[]).length,1);
  assert.match(form,/config\.signup/);
  assert.match(form,/config\.google/);
  assert.match(form,/signUp\(/);
  assert.match(form,/signInWithPassword\(/);
  assert.match(form,/signInWithOAuth\(/);
  assert.match(callback,/url\.origin !== AUTH_ORIGIN/);
  assert.match(callback,/exchangeCodeForSession/);
  assert.match(callback,/data\.user\.email_confirmed_at/);
  assert.match(callback,/AUTH_ORIGIN \+ "\/akun"/);
  assert.equal(AUTH_ORIGIN, "https://www.islami.or.id");
  for (const page of ["donasi-saya","kuitansi","pengaturan","favorit","notifikasi","referral","donation/success","donation/error","pay-qris/[orderId]"]) {
    assert.match(read("app/"+page+"/page.tsx"),/RestrictedServicePage/);
    assert.doesNotMatch(read("app/"+page+"/page.tsx"),/legacy-page|createBrowserClient|\.from\(/);
  }
});

test("private identity route HTTP and PWA navigations are not cached", () => {
  const config = read("next.config.ts");
  assert.match(config,/private, no-store, max-age=0/);
  assert.match(config,/cacheOnFrontEndNav:\s*false/);
  assert.match(config,/aggressiveFrontEndNavCaching:\s*false/);
  assert.match(config,/extendDefaultRuntimeCaching:\s*true/);
  assert.match(config,/handler:\s*"NetworkOnly"/);
});

test("middleware keeps public navigation independent and refreshes only staged account identity", () => {
  const middleware = read("middleware.ts");
  const publicReturn = middleware.indexOf('if (policy === "public")');
  const stageGate = middleware.indexOf('const config = getIdentityConfig()');
  const sdk = middleware.indexOf('createServerClient(config.url');
  const verify = middleware.indexOf('supabase.auth.getUser()');
  assert.ok(publicReturn >= 0 && publicReturn < stageGate && stageGate < sdk && sdk < verify);
  assert.match(middleware,/if \(!config\) \{[\s\S]*?return privateHeaders\(NextResponse.next\(\)\);/);
  assert.match(middleware,/policy === "identity-entry" \|\| policy === "maintenance-page"/);
  assert.doesNotMatch(middleware,/getSession\(|\.from\(|\.rpc\(|user_metadata/);
});
