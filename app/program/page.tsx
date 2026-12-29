// app/program/page.tsx
import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { publicMetadata, validSlug } from '@/lib/seo';
import { createClient } from '@sanity/client';
import { PUBLIC_SUMMARY_PROJECTION, PUBLIC_SUMMARY_REQUIRED, resolvePublicDonationSummary } from "@/lib/public-donation-summary.mjs";
import Campaign from '@/components/Campaign';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// Inisialisasi Sanity Client di level server
const serverClient = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'xqggeww8',
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || 'production',
  useCdn: false,
  apiVersion: '2024-01-01',
  perspective: 'published',
});

async function getProgramsData() {
  try {
    // 🚀 Perbaikan GROQ: Menyertakan pengambilan field donors & perhitungan jumlah donatur
    const data = await serverClient.fetch(
      `*[_type in ["program", "campaign"] && active != false] | order(order asc, _createdAt desc) {
        "id": _id,
        "title": title,
        "slug": slug.current,
        "image": coalesce(mainImage.asset->url, image.asset->url, banner.asset->url),
        "category": category,
        sectionType,
        "collectedRaw": coalesce(collectedAmount, collected, 0),
        "targetRaw": coalesce(targetAmount, 50000000),
        "daysLeft": daysLeft,
        "donorsCount": select(${PUBLIC_SUMMARY_REQUIRED} => null, coalesce(donorsCount, count(donors), 0)),
        ${PUBLIC_SUMMARY_PROJECTION}
      }`
    );

    if (Array.isArray(data)) {
      return data.filter((item: any) => validSlug(item.slug)).map((item: any) => {
        const summary = resolvePublicDonationSummary(item.publicDonationSummary, item.slug, item.publicSummaryRequired, {collectedAmount: item.collectedRaw, donorsCount: item.donorsCount ?? 0, targetAmount: item.targetRaw});
        return ({
        id: item.id,
        title: item.title,
        slug: item.slug || '',
        image: item.image || '/images/banner.png',
        category: item.category || 'Kebaikan',
        sectionType: item.sectionType || 'pilihan',
        collectedRaw: summary?.collectedAmount,
        targetRaw: summary?.targetAmount ?? item.targetRaw,
        daysLeft: item.daysLeft || null,
        donorsCount: summary?.donorsCount,
        summaryUnavailable: !summary,
      }); });
    }
    return [];
  } catch (error) {
    console.error('🔥 Server Fetch Error di Halaman Program:', error);
    return [];
  }
}

type Props = { searchParams: Promise<{ section?: string; cat?: string }> };
const sections = { mendesak: 'Mendesak', unggulan: 'Unggulan', pilihan: 'Pilihan' } as const;
const categories = { bencana: 'Bencana', 'sedekah-jumat': 'Sedekah Jumat', kifarat: 'Kifarat', 'bunga-bank': 'Donasi dari Bunga Bank' } as const;
const slugify = (text: unknown) => String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function filters(params: Awaited<Props['searchParams']>) {
  const section = typeof params.section === 'string' && Object.hasOwn(sections, params.section) ? params.section as keyof typeof sections : undefined;
  const cat = typeof params.cat === 'string' && Object.hasOwn(categories, params.cat) ? params.cat as keyof typeof categories : undefined;
  return { section, cat };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { section, cat } = filters(await searchParams);
  const meta = publicMetadata('Program Kebaikan', 'Temukan informasi program sedekah, infak, zakat, wakaf, dan program sosial di islami.or.id.', '/program');
  if (section || cat) meta.robots = { index: false, follow: true, googleBot: { index: false, follow: true } };
  return meta;
}

export default async function ProgramPage({ searchParams }: Props) {
  const { section, cat } = filters(await searchParams);
  const programs = await getProgramsData();
  const initialPrograms = programs.filter((item: any) => {
    if (section && item.sectionType !== section) return false;
    if (cat) {
      const term = cat === 'bunga-bank' ? 'bunga-bank' : cat;
      return [item.slug, item.title, item.category].some(value => slugify(value).includes(term));
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-stone-50 pt-6 pb-24">
      {/* 🚀 KUNCI FRAME MOBILE-FIRST (max-w-md mx-auto) */}
      <div className="w-full max-w-md mx-auto px-3 space-y-4">
        
        {/* Header Judul Halaman Mobile */}
        <div className="text-center space-y-1 bg-white p-5 border border-stone-200/80 shadow-xs">
          <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
            {section ? `Program ${sections[section]}` : cat ? `Program ${categories[cat]}` : 'Semua Program Kebaikan'}
          </h1>
          <p className="text-xs text-stone-500 font-normal">
            Jelajahi program kebaikan dan baca informasi lengkapnya.
          </p>
        </div>

        {/* List Card Program */}
        <div className="pt-2">
          {initialPrograms.length > 0 ? <Campaign initialData={initialPrograms} /> : (
            <div className="bg-white p-5 text-center text-sm text-slate-600">
              Belum ada program yang dapat ditampilkan.
              <Link href="/program" className="mt-3 block font-semibold text-sky-800">Lihat semua program</Link>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}