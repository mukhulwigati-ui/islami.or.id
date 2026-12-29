// app/api/campaign/[slug]/route.ts
import { NextResponse } from 'next/server';
import { createClient } from '@sanity/client';
import { PUBLIC_SUMMARY_PROJECTION, PUBLIC_SUMMARY_REQUIRED, PUBLIC_TRANSACTION_FILTER, resolvePublicDonationSummary } from '@/lib/public-donation-summary.mjs';

export const dynamic = 'force-dynamic';

const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || 'production',
  useCdn: false, // Wajib false agar data langsung ditarik real-time
  apiVersion: '2024-01-01',
  perspective: "published",
});

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;

    // 🚀 Query lengkap untuk menarik data kampanye, gambar, serta relasi donatur & laporan
    const query = `*[(_type == "program" || _type == "campaign") && (slug.current == $slug || slug == $slug)][0] {
      _id,
      title,
      "slug": coalesce(slug.current, slug),
      category,
      description,
      targetAmount,
      collectedRaw,
      "mainImageUrl": mainImage.asset->url,
      "imageUrl": image.asset->url,
      "thumbnailUrl": thumbnail.asset->url,
      "bannerUrl": banner.asset->url,
      "donorsCount": select(${PUBLIC_SUMMARY_REQUIRED} => null, count(*[_type == "donationTransaction" && ${PUBLIC_TRANSACTION_FILTER} && (programId == ^._id || programName == ^.title) && status == "success"])),
      ${PUBLIC_SUMMARY_PROJECTION},
      "reports": reports[]{
        title,
        content,
        "date": _createdAt
      }
    }`;

    const data = await client.fetch(query, { slug });

    if (!data) {
      return NextResponse.json({ success: false, message: 'Campaign tidak ditemukan' }, { status: 404 });
    }

    const summary = resolvePublicDonationSummary(data.publicDonationSummary, data.slug, data.publicSummaryRequired, {
      collectedAmount: data.collectedRaw || 0,
      targetAmount: data.targetAmount || 50000000,
      donorsCount: Number.isSafeInteger(data.donorsCount) && data.donorsCount >= 0 ? data.donorsCount : 0,
    });
    if (!summary) return NextResponse.json({ success: false, message: "Ringkasan donasi sementara belum tersedia." }, {status:503,headers:{"Cache-Control":"no-store"}});

    // 🚀 MASTER LOGIC: Pilih gambar mana pun yang tersedia dari database Sanity
    const finalImageUrl = data.mainImageUrl || data.imageUrl || data.thumbnailUrl || data.bannerUrl || null;

    return NextResponse.json({ 
      success: true, 
      data: {
        _id: data._id,
        title: data.title,
        slug: data.slug,
        category: data.category,
        description: data.description,
        targetAmount: summary.targetAmount,
        collectedRaw: summary.collectedAmount,
        image: finalImageUrl, // Disamakan agar sesuai dengan pemanggilan di komponen frontend
        donorsCount: summary.donorsCount,
        reports: data.reports || []
      }
    });
  } catch (error: any) {
    console.error('🔥 Gagal memuat detail campaign:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}