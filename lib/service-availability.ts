// Public content is independent from identity and all financial services.
// A future security-reviewed code change, not just an environment variable,
// is required to connect the legacy financial/profile implementations again.
export const AUTH_ORIGIN = "https://www.islami.or.id";
const EXPECTED_SUPABASE_HOST = "vnneqinjvfxqkukvcyzm.supabase.co";

export type Env = Readonly<Record<string, string | undefined>>;
export type ClosedService = "account-data" | "donation" | "fundraiser" | "view-counter";

export interface IdentityConfig {
  url: string;
  key: string;
  signup: boolean;
  google: boolean;
}

function isBrowserSafeKey(key: string): boolean {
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

export function getIdentityConfig(env: Env = process.env): IdentityConfig | null {
  if (env.ISLAMI_ACCOUNT_STAGE !== "identity-only") return null;
  let url: URL;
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

export function isServiceAvailable(service: ClosedService, _env: Env = process.env): boolean {
  // These implementations have unresolved authorization/data-privacy audit
  // findings. Environment settings alone cannot bypass reviewed source gates.
  switch (service) {
    case "account-data":
    case "donation":
    case "fundraiser":
    case "view-counter":
      return false;
  }
}

export function deniedServiceResponse(service: ClosedService): Response {
  return Response.json({
    success: false,
    code: "SERVICE_TEMPORARILY_UNAVAILABLE",
    message: service === "donation" ? "Layanan transaksi donasi sementara belum tersedia." :
      service === "fundraiser" ? "Layanan fundraiser sementara belum tersedia." :
      service === "view-counter" ? "Jumlah pembaca sementara belum tersedia." :
      "Layanan data akun sementara belum tersedia.",
  }, {
    status: 503,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
