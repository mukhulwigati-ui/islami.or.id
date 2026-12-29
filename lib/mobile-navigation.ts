// The navigation is presentation only. Account and donation routes must keep
// their own server-side authentication/availability checks.
export const MOBILE_NAV_ITEMS = [
  { label: "Beranda", href: "/", icon: "home" },
  { label: "Program", href: "/program", icon: "program" },
  { label: "Donasi Saya", href: "/donasi-saya", icon: "donations", private: true },
  { label: "Berita", href: "/news", icon: "news" },
  { label: "Akun", href: "/akun", icon: "account", private: true },
] as const;

function under(path: string, prefix: string) {
  return path === prefix || path.startsWith(prefix + "/");
}

export function isStudioPath(path: string) {
  return under(path, "/studio");
}

export function showMobileNavigation(path: string) {
  // Campaign and checkout have their own fixed action bars; never overlay them.
  return !isStudioPath(path) && !["/campaign", "/donation", "/pay-qris", "/thank-you"].some(prefix => under(path, prefix));
}

export function activeMobileTab(path: string, href: string) {
  if (href === "/") return path === "/";
  if (href === "/program") return under(path, href) || under(path, "/search") || under(path, "/kalkulator");
  if (href === "/akun") return under(path, href) || ["/login", "/pengaturan", "/notifikasi", "/favorit", "/referral"].some(prefix => under(path, prefix));
  if (href === "/donasi-saya") return under(path, href) || under(path, "/kuitansi");
  return under(path, href);
}
