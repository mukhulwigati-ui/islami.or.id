import type { MetadataRoute } from "next";
import { createClient } from "@sanity/client";
import { PUBLIC_STATIC_PATHS, SITE_URL, validDate, validSlug } from "@/lib/seo";

// Runtime request prevents a temporary Sanity outage from baking an empty or stale sitemap into a deploy.
export const dynamic = "force-dynamic";
const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "xqggeww8",
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || "production",
  apiVersion: "2026-09-19", useCdn: true, perspective: "published",
});
interface Item { slug?: string; updatedAt?: string; publishedAt?: string; createdAt?: string; }

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = new Map<string, MetadataRoute.Sitemap[number]>();
  function add(path: string, lastModified?: string) {
    const url = new URL(path, SITE_URL).href;
    entries.set(url, { url, ...(lastModified ? { lastModified } : {}) });
  }
  for (const path of PUBLIC_STATIC_PATHS) add(path);
  const data = await client.fetch<{ campaigns?: Item[]; news?: Item[] }>(`{
    "campaigns": *[_type in ["program","campaign"] && active != false && defined(slug.current)] {
      "slug": slug.current, "updatedAt": _updatedAt, "createdAt": _createdAt
    },
    "news": *[_type == "news" && defined(slug.current)] {
      "slug": slug.current, publishedAt, "updatedAt": _updatedAt, "createdAt": _createdAt
    }
  }`, {}, { next: { revalidate: 3600 } });
  for (const [prefix, items] of [["campaign", data.campaigns], ["news", data.news]] as const) {
    for (const item of items ?? []) {
      const slug = validSlug(item.slug);
      if (!slug) continue;
      add(`/${prefix}/${encodeURIComponent(slug)}`, validDate(item.updatedAt) || validDate(item.publishedAt) || validDate(item.createdAt));
    }
  }
  return [...entries.values()];
}
