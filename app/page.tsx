// app/page.tsx

import React, { Suspense } from "react";
import Link from "next/link";
import { Calculator, CircleHelp, HeartHandshake, Newspaper } from "lucide-react";
import type { Metadata } from "next";
import { createClient } from "@sanity/client";

import { PUBLIC_SUMMARY_PROJECTION, PUBLIC_SUMMARY_REQUIRED, PUBLIC_TRANSACTION_FILTER, resolvePublicDonationSummary } from "@/lib/public-donation-summary.mjs";

import Hero, {
  type HeroBanner,
} from "@/components/Hero";

import TotalAccumulationWidget from "@/components/TotalAccumulationWidget";
import Campaign from "@/components/Campaign";
import News from "@/components/News";
import Footer from "@/components/Footer";
import ReferralTracker from "@/components/ReferralTracker";

// ============================================================================
// KONFIGURASI SITUS
// ============================================================================

const SITE_URL =
  "https://www.islami.or.id";

const SITE_NAME =
  "islami.or.id";

const SITE_DESCRIPTION =
  "islami.or.id adalah portal Islam Indonesia yang menyajikan artikel Al-Qur'an, hadis, fikih, doa, sejarah Islam, keluarga Muslim, zakat, sedekah, wakaf, serta berbagai program dan inspirasi kebaikan.";

const HOME_TITLE =
  "islami.or.id | Portal Islam & Inspirasi Muslim Indonesia";

// ============================================================================
// SOCIAL SHARE IMAGE
// ============================================================================
//
// Gambar social share TIDAK lagi didefinisikan manual dari page.tsx.
// Gunakan Next.js file-based metadata:
//
// app/opengraph-image.jpg
// app/twitter-image.jpg
//
// Pastikan kedua file berukuran 1200 x 630 px.
// Next.js akan otomatis menghasilkan URL gambar beserta metadata ukuran/type.
// ============================================================================

// ============================================================================
// RENDERING STRATEGY
// ============================================================================

export const dynamic =
  "force-dynamic";

export const revalidate =
  0;

// ============================================================================
// SEO METADATA
// ============================================================================

export const metadata: Metadata = {
  // Gunakan absolute agar title homepage tidak ditambah lagi oleh
  // template title dari app/layout.tsx.
  title: {
    absolute: HOME_TITLE,
  },

  description: SITE_DESCRIPTION,

  alternates: {
    canonical: SITE_URL,
  },

  robots: {
    index: true,
    follow: true,

    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  // Jangan menambahkan openGraph.images di sini.
  // Gambar otomatis berasal dari app/opengraph-image.jpg.
  openGraph: {
    title: HOME_TITLE,
    description:
      "Temukan artikel Islam, Al-Qur'an, hadis, fikih, doa, sejarah Islam, keluarga Muslim, zakat, sedekah, wakaf, serta berbagai inspirasi dan program kebaikan.",
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: "id_ID",
    type: "website",
  },

  // Jangan menambahkan twitter.images di sini.
  // Gambar otomatis berasal dari app/twitter-image.jpg.
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description:
      "Artikel Islam, Al-Qur'an, hadis, fikih, doa, sejarah Islam, keluarga Muslim, zakat, sedekah, wakaf, dan inspirasi kebaikan.",
  },
};

// ============================================================================
// SANITY
// ============================================================================

const projectId =
  process.env
    .NEXT_PUBLIC_SANITY_PROJECT_ID ||
  "xqggeww8";

const dataset =
  process.env
    .NEXT_PUBLIC_SANITY_DATASET ||
  "production";

const serverClient =
  createClient({
    projectId,

    dataset,

    apiVersion:
      "2026-08-31",

    useCdn:
      false,

    perspective:
      "published",
  });

// ============================================================================
// TYPES
// ============================================================================

interface SanityHeroBanner {
  id?: string;

  title?: string;

  imageUrl?: string;

  linkUrl?: string;
}

interface ProgramDonor {
  name?: string;

  amount?: number;

  date?: string;

  orderId?: string;

  transactionId?: string;
}

interface SanityProgram {
  id: string;

  title?: string;

  slug?: string;

  category?: string;

  sectionType?: string;

  image?: string;

  collectedAmount?: number;

  collectedRaw?: number;

  collected?: number;

  targetAmount?: number;

  daysLeft?: number;

  donors?: ProgramDonor[];
  publicDonationSummary?: unknown;
  publicSummaryRequired?: boolean;
}

interface SuccessTransaction {
  id?: string;

  orderId?: string;

  transactionId?: string;


  amount?: number;

  paymentAmount?: number;

  paidAt?: string;

  createdAt?: string;

  programId?: string;

  programSlug?: string;

  programTitle?: string;
}

interface HomePageData {
  heroBanners?:
    SanityHeroBanner[];

  mendesak?:
    SanityProgram[];

  unggulan?:
    SanityProgram[];

  pilihan?:
    SanityProgram[];

  transactions?:
    SuccessTransaction[];
}

interface HomeProgram {
  id: string;

  _id: string;

  title: string;

  slug: string;

  category: string;

  sectionType: string;

  image: string;

  collectedAmount: number | undefined;

  collectedRaw: number | undefined;

  collected: string;

  targetAmount: number;

  target: string;

  daysLeft: number;

  donorsCount: number | undefined;
  summaryUnavailable?: boolean;
}

// ============================================================================
// HELPERS
// ============================================================================

function safeNumber(
  value: unknown
): number {
  const result =
    Number(
      value ?? 0
    );

  if (
    !Number.isFinite(
      result
    ) ||
    result < 0
  ) {
    return 0;
  }

  return result;
}

function normalizeText(
  value: unknown
): string {
  return String(
    value ?? ""
  )
    .trim()
    .toLowerCase();
}

function formatRupiah(
  value: number
): string {
  return `Rp ${value.toLocaleString(
    "id-ID"
  )}`;
}

function formatDonationDate(
  value?: string
): string {
  if (!value) {
    return "Baru saja";
  }

  const date =
    new Date(
      value
    );

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "Baru saja";
  }

  try {
    return new Intl.DateTimeFormat(
      "id-ID",
      {
        day:
          "numeric",

        month:
          "short",

        year:
          "numeric",

        timeZone:
          "Asia/Jakarta",
      }
    ).format(
      date
    );
  } catch {
    return "Baru saja";
  }
}

// ============================================================================
// GROQ HOMEPAGE
// ============================================================================
//
// donationTransaction sukses diambil langsung bersama data homepage.
//
// Jadi homepage TIDAK lagi bergantung penuh pada:
//
// collectedAmount
// collectedRaw
//
// Kedua field tersebut hanya menjadi fallback untuk data legacy.
// ============================================================================

const HOME_QUERY = `
{
  "heroBanners": *[
    _type in [
      "heroBanner",
      "banner"
    ] &&
    active != false
  ]
  | order(
      order asc,
      _createdAt desc
    )[0...10] {
      "id": _id,

      "title": coalesce(
        title,
        name,
        "islami.or.id"
      ),

      "imageUrl": coalesce(
        image.asset->url,
        banner.asset->url
      ),

      "linkUrl": coalesce(
        link,
        linkUrl
      )
  },

  "mendesak": *[
    _type == "program" &&
    sectionType == "mendesak" &&
    defined(slug.current)
  ]
  | order(
      _createdAt desc
    )[0...5] {
      "id": _id,

      title,

      "slug":
        slug.current,

      category,

      sectionType,

      "image": coalesce(
        image.asset->url,
        mainImage.asset->url,
        thumbnail.asset->url,
        banner.asset->url,
        ""
      ),

      collectedAmount,

      collectedRaw,

      collected,

      targetAmount,

      daysLeft,

      ${PUBLIC_SUMMARY_PROJECTION},
      "donors": select(${PUBLIC_SUMMARY_REQUIRED} => [], donors[]{orderId, transactionId})
  },

  "unggulan": *[
    _type == "program" &&
    sectionType == "unggulan" &&
    defined(slug.current)
  ]
  | order(
      _createdAt desc
    )[0...5] {
      "id": _id,

      title,

      "slug":
        slug.current,

      category,

      sectionType,

      "image": coalesce(
        image.asset->url,
        mainImage.asset->url,
        thumbnail.asset->url,
        banner.asset->url,
        ""
      ),

      collectedAmount,

      collectedRaw,

      collected,

      targetAmount,

      daysLeft,

      ${PUBLIC_SUMMARY_PROJECTION},
      "donors": select(${PUBLIC_SUMMARY_REQUIRED} => [], donors[]{orderId, transactionId})
  },

  "pilihan": *[
    _type == "program" &&
    (
      sectionType == "pilihan" ||
      !defined(sectionType)
    ) &&
    defined(slug.current)
  ]
  | order(
      _createdAt desc
    )[0...5] {
      "id": _id,

      title,

      "slug":
        slug.current,

      category,

      sectionType,

      "image": coalesce(
        image.asset->url,
        mainImage.asset->url,
        thumbnail.asset->url,
        banner.asset->url,
        ""
      ),

      collectedAmount,

      collectedRaw,

      collected,

      targetAmount,

      daysLeft,

      ${PUBLIC_SUMMARY_PROJECTION},
      "donors": select(${PUBLIC_SUMMARY_REQUIRED} => [], donors[]{orderId, transactionId})
  },

  "transactions": select(${PUBLIC_SUMMARY_REQUIRED} => [], *[
    _type ==
      "donationTransaction" &&
    ${PUBLIC_TRANSACTION_FILTER} &&
    status ==
      "success"
  ]
  | order(
      coalesce(
        paidAt,
        _createdAt
      ) desc
    ) {
      "id": _id,

      orderId,

      transactionId,


      amount,

      paymentAmount,

      paidAt,

      "createdAt":
        _createdAt,

      "programId":
        programName->_id,

      "programSlug":
        programName->slug.current,

      "programTitle":
        programName->title
  })
}
`;

// ============================================================================
// FORMAT PROGRAM
// ============================================================================

function formatPrograms(
  programs:
    SanityProgram[],

  transactions:
    SuccessTransaction[]
): HomeProgram[] {
  return programs.map(
    (program) => {
      // ======================================================================
      // TRANSAKSI SUKSES MILIK PROGRAM
      // ======================================================================

      const matchingTransactions =
        transactions.filter(
          (tx) => {
            // ---------------------------------------------------------------
            // Reference Sanity adalah pencocokan utama.
            // ---------------------------------------------------------------

            if (
              tx.programId &&
              tx.programId ===
                program.id
            ) {
              return true;
            }

            // ---------------------------------------------------------------
            // Fallback slug.
            // ---------------------------------------------------------------

            if (
              tx.programSlug &&
              program.slug &&
              normalizeText(
                tx.programSlug
              ) ===
                normalizeText(
                  program.slug
                )
            ) {
              return true;
            }

            // ---------------------------------------------------------------
            // Legacy fallback judul.
            // ---------------------------------------------------------------

            if (
              tx.programTitle &&
              program.title &&
              normalizeText(
                tx.programTitle
              ) ===
                normalizeText(
                  program.title
                )
            ) {
              return true;
            }

            return false;
          }
        );

      // ======================================================================
      // TOTAL TRANSAKSI SUKSES
      //
      // amount = nominal donasi sebenarnya.
      // paymentAmount = nominal QRIS yang mungkin mengandung kode unik.
      //
      // TOTAL CAMPAIGN HARUS menggunakan amount.
      // ======================================================================

      const transactionTotal =
        matchingTransactions.reduce(
          (
            total,
            tx
          ) =>
            total +
            safeNumber(
              tx.amount
            ),
          0
        );

      // ======================================================================
      // DATA LEGACY
      // ======================================================================

      const storedCollectedAmount =
        safeNumber(
          program.collectedAmount
        );

      const storedCollectedRaw =
        safeNumber(
          program.collectedRaw
        );

      const storedCollected =
        safeNumber(
          program.collected
        );

      const legacyAmount =
        Math.max(
          storedCollectedAmount,
          storedCollectedRaw,
          storedCollected
        );

      // ======================================================================
      // TOTAL FINAL
      //
      // Jika sudah mempunyai transaction success:
      // donationTransaction menjadi sumber utama.
      //
      // Jika belum:
      // fallback data lama.
      // ======================================================================

      const finalCollectedAmount =
        matchingTransactions.length >
        0
          ? transactionTotal
          : legacyAmount;

      // ======================================================================
      // DONATUR DARI TRANSAKSI SUKSES
      // ======================================================================

      const transactionDonors:
        ProgramDonor[] =
        matchingTransactions.map(
          (tx) => ({
            orderId:
              tx.orderId,

            transactionId:
              tx.transactionId,
          })
        );

      // ======================================================================
      // DONATUR LEGACY
      // ======================================================================

      const legacyDonors =
        Array.isArray(
          program.donors
        )
          ? program.donors
          : [];

      // ======================================================================
      // ANTI DUPLIKAT
      //
      // Webhook Casaku dapat memasukkan donor ke program.donors.
      // Transaksi yang sama juga ada di donationTransaction.
      //
      // Kita hilangkan duplikat berdasarkan transactionId dan orderId.
      // ======================================================================

      const transactionIds =
        new Set(
          transactionDonors
            .map(
              (donor) =>
                donor.transactionId
            )
            .filter(
              (
                value
              ): value is string =>
                Boolean(
                  value
                )
            )
        );

      const orderIds =
        new Set(
          transactionDonors
            .map(
              (donor) =>
                donor.orderId
            )
            .filter(
              (
                value
              ): value is string =>
                Boolean(
                  value
                )
            )
        );

      const filteredLegacyDonors =
        legacyDonors.filter(
          (donor) => {
            if (
              donor.transactionId &&
              transactionIds.has(
                donor.transactionId
              )
            ) {
              return false;
            }

            if (
              donor.orderId &&
              orderIds.has(
                donor.orderId
              )
            ) {
              return false;
            }

            return true;
          }
        );

      const combinedDonors =
        [
          ...transactionDonors,
          ...filteredLegacyDonors,
        ];

      // ======================================================================
      // TARGET
      // ======================================================================

      const targetAmount =
        safeNumber(
          program.targetAmount
        ) ||
        50_000_000;

      const summary = resolvePublicDonationSummary(program.publicDonationSummary, program.slug, program.publicSummaryRequired, {
        collectedAmount: finalCollectedAmount, donorsCount: combinedDonors.length, targetAmount,
      });

      // ======================================================================
      // OUTPUT
      // ======================================================================

      return {
        id:
          program.id,

        _id:
          program.id,

        title:
          program.title ||
          "Program Kebaikan",

        slug:
          program.slug ||
          "",

        category:
          program.category ||
          "Kemanusiaan",

        sectionType:
          program.sectionType ||
          "pilihan",

        image:
          program.image ||
          "",

        collectedAmount:
          summary?.collectedAmount,

        collectedRaw:
          summary?.collectedAmount,

        collected:
          summary ? formatRupiah(summary.collectedAmount) : "Belum tersedia",

        targetAmount: summary?.targetAmount ?? targetAmount,

        target: formatRupiah(summary?.targetAmount ?? targetAmount),

        daysLeft:
          safeNumber(
            program.daysLeft
          ),

        donorsCount:
          summary?.donorsCount,
        summaryUnavailable: !summary,
      };
    }
  );
}

// ============================================================================
// GET HOMEPAGE DATA
// ============================================================================

async function getHomePageData(): Promise<HomePageData> {
  try {
    const data =
      await serverClient.fetch<HomePageData>(
        HOME_QUERY,
        {},
        {
          cache:
            "no-store",
        }
      );

    return {
      heroBanners:
        Array.isArray(
          data?.heroBanners
        )
          ? data.heroBanners
          : [],

      mendesak:
        Array.isArray(
          data?.mendesak
        )
          ? data.mendesak
          : [],

      unggulan:
        Array.isArray(
          data?.unggulan
        )
          ? data.unggulan
          : [],

      pilihan:
        Array.isArray(
          data?.pilihan
        )
          ? data.pilihan
          : [],

      transactions:
        Array.isArray(
          data?.transactions
        )
          ? data.transactions
          : [],
    };
  } catch (error) {
    console.error(
      "[HOMEPAGE] Gagal mengambil data dari Sanity:",
      error
    );

    return {
      heroBanners: [],
      mendesak: [],
      unggulan: [],
      pilihan: [],
      transactions: [],
    };
  }
}

// ============================================================================
// HOMEPAGE
// ============================================================================

export default async function HomePage() {
  const data =
    await getHomePageData();

  // ==========================================================================
  // HERO
  // ==========================================================================

  const heroBanners:
    HeroBanner[] =
    (
      data.heroBanners ||
      []
    )
      .filter(
        (
          item
        ): item is SanityHeroBanner & {
          imageUrl: string;
        } =>
          Boolean(
            item &&
              typeof item.imageUrl ===
                "string" &&
              item.imageUrl
                .trim()
                .length >
                0
          )
      )
      .map(
        (
          item,
          index
        ) => ({
          _id:
            item.id ||
            `homepage-hero-${index}`,

          title:
            item.title ||
            "islami.or.id",

          imageUrl:
            item.imageUrl,

          linkUrl:
            item.linkUrl ||
            undefined,
        })
      );

  // ==========================================================================
  // TRANSACTIONS
  // ==========================================================================

  const successTransactions =
    Array.isArray(
      data.transactions
    )
      ? data.transactions
      : [];

  // ==========================================================================
  // PROGRAM
  // ==========================================================================

  const mendesakPrograms =
    formatPrograms(
      Array.isArray(
        data.mendesak
      )
        ? data.mendesak
        : [],

      successTransactions
    );

  const unggulanPrograms =
    formatPrograms(
      Array.isArray(
        data.unggulan
      )
        ? data.unggulan
        : [],

      successTransactions
    );

  const pilihanPrograms =
    formatPrograms(
      Array.isArray(
        data.pilihan
      )
        ? data.pilihan
        : [],

      successTransactions
    );

  // ==========================================================================
  // STRUCTURED DATA
  // ==========================================================================

  const structuredData = {
    "@context":
      "https://schema.org",

    "@graph": [
      {
        "@type":
          "WebSite",

        "@id":
          `${SITE_URL}/#website`,

        url:
          SITE_URL,

        name:
          SITE_NAME,

        alternateName:
          "Islami",

        description:
          SITE_DESCRIPTION,

        inLanguage:
          "id-ID",

        publisher: {
          "@id":
            `${SITE_URL}/#organization`,
        },
      },

      {
        "@type":
          "Organization",

        "@id":
          `${SITE_URL}/#organization`,

        name:
          SITE_NAME,

        alternateName:
          "Islami",

        url:
          SITE_URL,
      },

      {
        "@type":
          "WebPage",

        "@id":
          `${SITE_URL}/#webpage`,

        url:
          SITE_URL,

        name:
          "islami.or.id | Portal Islam & Inspirasi Muslim Indonesia",

        description:
          SITE_DESCRIPTION,

        inLanguage:
          "id-ID",

        isPartOf: {
          "@id":
            `${SITE_URL}/#website`,
        },

        about: {
          "@id":
            `${SITE_URL}/#organization`,
        },

      },
    ],
  };

  const jsonLd =
    JSON.stringify(
      structuredData
    ).replace(
      /</g,
      "\\u003c"
    );

  // ==========================================================================
  // RENDER
  // ==========================================================================

  return (
    <>
      {/* ==================================================================== */}
      {/* STRUCTURED DATA */}
      {/* ==================================================================== */}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html:
            jsonLd,
        }}
      />

      {/* ==================================================================== */}
      {/* REFERRAL TRACKER */}
      {/* ==================================================================== */}

      <Suspense
        fallback={
          null
        }
      >
        <ReferralTracker />
      </Suspense>

      {/* ==================================================================== */}
      {/* MAIN */}
      {/* ==================================================================== */}

      <main className="islami-home flex min-h-screen w-full flex-col items-center justify-start bg-stone-50 pb-6">
        <div className="mx-auto w-full max-w-md space-y-5 px-4 py-4">

          {/* ================================================================ */}
          {/* HERO */}
          {/* ================================================================ */}

          <Hero
            initialBanners={
              heroBanners
            }
          />

          <section aria-labelledby="home-intro" className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
            <h1 id="home-intro" className="text-lg font-bold leading-snug text-stone-900">Portal Islam &amp; Inspirasi Muslim Indonesia</h1>
            <p className="text-xs leading-relaxed text-stone-600">Baca artikel Islam, panduan zakat, dan informasi program kebaikan di islami.or.id.</p>
            <nav aria-label="Jelajahi islami.or.id" className="grid grid-cols-4 gap-2 text-center">
              {[
                { label: "Program", href: "/program", icon: HeartHandshake },
                { label: "Hitung Zakat", href: "/kalkulator", icon: Calculator },
                { label: "Berita & Artikel", href: "https://berita.islami.or.id/", icon: Newspaper },
                { label: "Bantuan", href: "/bantuan", icon: CircleHelp },
              ].map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href} className="flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-lg p-1 text-[11px] font-semibold leading-tight text-stone-700 hover:bg-amber-50 focus-visible:ring-2 focus-visible:ring-amber-600">
                  <span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-800"><Icon size={23} aria-hidden="true" /></span>
                  {label}
                </Link>
              ))}
            </nav>
            <Link href="/peta-situs" className="sr-only focus:not-sr-only">Peta situs</Link>
          </section>

          {/* ================================================================ */}
          {/* TOTAL AKUMULASI */}
          {/* ================================================================ */}

          <TotalAccumulationWidget />

          {/* ================================================================ */}
          {/* PROGRAM */}
          {/* ================================================================ */}

          <Campaign
            mendesak={
              mendesakPrograms
            }

            unggulan={
              unggulanPrograms
            }

            pilihan={
              pilihanPrograms
            }
          />

          {/* ================================================================ */}
          {/* NEWS */}
          {/* ================================================================ */}

          <News />

          {/* ================================================================ */}
          {/* FOOTER */}
          {/* ================================================================ */}

          <Footer />
        </div>
      </main>
    </>
  );
}