import { legacyNewsRedirect } from "@/lib/portal-links.mjs";

export function GET() { return legacyNewsRedirect(); }
export function HEAD() { return legacyNewsRedirect(); }
