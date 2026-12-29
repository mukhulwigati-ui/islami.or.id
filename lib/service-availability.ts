// Public content is independent from identity and all financial services.
// A future security-reviewed code change, not just an environment variable,
// is required to connect the legacy financial/profile implementations again.
export const AUTH_ORIGIN = "https://www.islami.or.id";

export type Env = Readonly<Record<string, string | undefined>>;
export type ClosedService = "account-data" | "donation" | "fundraiser" | "view-counter";

export interface IdentityConfig {
  url: string;
  key: string;
  signup: boolean;
  google: boolean;
}

import { getIdentityConfig as validateIdentityConfig } from "./identity-config.mjs";

export function getIdentityConfig(env: Env = process.env): IdentityConfig | null {
  return validateIdentityConfig(env);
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
