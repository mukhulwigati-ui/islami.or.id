import type { Metadata } from "next";

export const SITE_URL = "https://www.islami.or.id";
export const DEFAULT_IMAGE = SITE_URL + "/opengraph-image.jpg";
export const PUBLIC_STATIC_PATHS = ["/", "/news", "/program", "/kalkulator", "/peta-situs", "/tentang-kami", "/bantuan", "/faq", "/kontak", "/kebijakan-privasi", "/syarat-ketentuan", "/refund-policy"] as const;
export const PRIVATE_PATHS = ["/api", "/admin", "/dashboard", "/auth", "/login", "/register", "/profile", "/akun", "/donasi-saya", "/favorit", "/notifikasi", "/pengaturan", "/kuitansi", "/referral", "/studio", "/checkout", "/payment", "/pay-qris", "/donation", "/thank-you", "/fundraiser/stats"] as const;

export function publicMetadata(title: string, description: string, path: string): Metadata {
  const canonical = new URL(path, SITE_URL).href;
  return {
    title, description,
    alternates: { canonical },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    openGraph: {
      type: "website", locale: "id_ID", siteName: "islami.or.id",
      title: title + " | islami.or.id", description, url: canonical,
      images: [{ url: DEFAULT_IMAGE, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [DEFAULT_IMAGE] },
  };
}

export function privateMetadata(title: string): Metadata {
  return {
    title,
    robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  };
}

export function validSlug(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const slug = input.trim();
  // Both detail routes are single-segment, never include an encoded slash,
  // query, fragment, dot traversal, or an empty attribute.
  return slug && !/[/?#\\\\%\u0000-\u0020\u007f]/u.test(slug) && slug !== "." && slug !== ".." ? slug : null;
}

export function validDate(value?: string | null): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
