// Default-deny independently of service credentials; dynamic segments are
// restricted to a single public slug, and file extensions never bypass guards.
const publicPages = new Set([
  "/", "/program", "/search", "/bantuan", "/faq", "/kalkulator",
  "/kebijakan-privasi", "/kontak", "/peta-situs", "/refund-policy",
  "/syarat-ketentuan", "/tentang-kami", "/news",
  "/sitemap.xml", "/robots.txt", "/manifest.json", "/favicon.ico",
  "/opengraph-image.jpg", "/opengraph-image.png", "/og-image.jpg",
  "/google-icon.svg", "/window.svg", "/vercel.svg", "/file.svg", "/globe.svg", "/next.svg",
  "/googlef99977982c88963c.html", "/google1220f39210712cc8.html",
  "/zakat", "/sw.js",
]);
const publicApis = new Set(["/api/programs", "/api/news", "/api/search"]);
const maintenancePages = new Set(["/donasi-saya", "/kuitansi", "/pengaturan",
  "/favorit", "/notifikasi", "/referral", "/donation/success", "/donation/error"]);
export type RequestPolicy = "public" | "identity-entry" | "identity-account" | "maintenance-page" | "deny";
export function classifyRequest(pathname: string, method: string): RequestPolicy {
  if (method !== "GET" && method !== "HEAD") return "deny";
  if (pathname === "/login" || pathname === "/auth/callback") return "identity-entry";
  if (pathname === "/akun") return "identity-account";
  if (maintenancePages.has(pathname) || /^\/pay-qris\/[A-Za-z0-9_-]+$/.test(pathname)) return "maintenance-page";
  if (publicApis.has(pathname) || /^\/api\/(news|campaign)\/[A-Za-z0-9_-]+$/.test(pathname)) return "public";
  if (publicPages.has(pathname) || /^\/(news|campaign)\/[A-Za-z0-9_-]+$/.test(pathname)) return "public";
  if (pathname === "/_next/image" || pathname.startsWith("/_next/static/") ||
      /^\/images\/[A-Za-z0-9_.-]+\.(png|jpe?g|webp|svg|gif|ico)$/.test(pathname) ||
      /^\/(workbox|fallback)-[a-f0-9]+\.js$/.test(pathname)) return "public";
  return "deny";
}
