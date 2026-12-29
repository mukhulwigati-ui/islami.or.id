// Shared runtime/build validator, plain JavaScript so the Cloudflare build does not require TypeScript stripping.
const EXPECTED_SUPABASE_HOST = "vnneqinjvfxqkukvcyzm.supabase.co";
function isBrowserSafeKey(key) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  // Legacy Supabase anon JWTs are public credentials. This check is not
  // token authentication; it prevents accidentally accepting a secret key.
  try {
    const segments = key.split(".");
    if (segments.length !== 3 || segments.some(segment => !segment)) return false;
    const encoded = segments[1].replace(/-/g, "+").replace(/_/g, "/");
    const raw = atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "="));
    const payload = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
    return payload.role === "anon" && payload.ref === EXPECTED_SUPABASE_HOST.split(".")[0];
  } catch {
    return false;
  }
}

/** @param {Readonly<Record<string, string | undefined>>} env */
export function getIdentityConfig(env = process.env) {
  if (env.ISLAMI_ACCOUNT_STAGE !== "identity-only") return null;
  let url;
  try {
    url = new URL(env.NEXT_PUBLIC_SUPABASE_URL || "");
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== EXPECTED_SUPABASE_HOST ||
      url.port || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;

  const key = (env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!isBrowserSafeKey(key)) return null;
  return {
    url: url.origin,
    key,
    signup: env.ISLAMI_IDENTITY_SIGNUP_ENABLED === "true",
    google: env.ISLAMI_IDENTITY_GOOGLE_ENABLED === "true",
  };
}
