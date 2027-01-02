// components/Hero.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import PublicImage from '@/components/PublicImage';
import { X, UserPlus, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';

export interface HeroBanner {
  _id: string;
  title?: string;
  imageUrl: string;
  linkUrl?: string;
}

const DEFAULT_BANNERS: HeroBanner[] = [
  {
    _id: 'default-1',
    title: 'Mau Harta Bertambah dan Berkah - Jangan Berat Untuk Berzakat',
    imageUrl: 'https://images.unsplash.com/photo-1532629345422-7515fe926fb8?q=80&w=800&auto=format&fit=crop',
    linkUrl: '/program?cat=zakat',
  },
  {
    _id: 'default-2',
    title: 'Sedekah Subuh Pembuka Pintu Rezeki',
    imageUrl: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?q=80&w=800&auto=format&fit=crop',
    linkUrl: '/program?cat=sedekah-subuh',
  },
  {
    _id: 'default-3',
    title: 'Tunaikan Infaq Produktif Untuk Ummat',
    imageUrl: 'https://images.unsplash.com/photo-1542810634-71277d95dcbb?q=80&w=800&auto=format&fit=crop',
    linkUrl: '/program?cat=infaq',
  },
];

interface HeroProps {
  initialBanners?: HeroBanner[];
}

export default function Hero({ initialBanners = [] }: HeroProps) {
  const router = useRouter();
  const banners = initialBanners.length > 0 ? initialBanners : DEFAULT_BANNERS;
  const [currentIndex, setCurrentIndex] = useState(0);

  const [isExpanded, setIsExpanded] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);


  const allCategories = [
    { name: 'Zakat', icon: '/images/zakat.jpg', href: '/campaign/zakat-maal', glowing: true },
    { name: 'Infaq', icon: '/images/infaq.jpg', href: '/campaign/infaq-syiar-dakwah', glowing: false },
    { name: 'Sedekah Subuh', icon: '/images/sedekah-subuh.jpg', href: '/campaign/sedekah-subuh', glowing: false },
    { name: 'Bencana', icon: '/images/bencana.webp', href: '/program?cat=bencana', glowing: false },
    { name: 'Fidyah', icon: '/images/fidyah.jpg', href: '/campaign/bayar-fidyah-untuk-dhuafa-pelosok', glowing: true },
    { name: 'Wakaf', icon: '/images/wakaf.jpg', href: '/campaign/wakaf', glowing: false },
    { name: 'ORTA', icon: '/images/orta.png', href: '/campaign/jadi-orang-tua-asuh-selamatkan-masa-depan-ribuan-yatim', glowing: false },
    { name: 'Sedekah Jumat', icon: '/images/sedekah-jumat.png', href: '/program?cat=sedekah-jumat', glowing: false },
    { name: 'Kifarat', icon: '/images/kifarat.jpeg', href: '/program?cat=kifarat', glowing: false },
    { name: 'Donasi Dari Bunga Bank', icon: '/images/bunga.jpg', href: '/program?cat=bunga-bank', glowing: false },
    { name: 'Gabung Member', icon: '/images/fundraiser.png', href: '#', isAuthBtn: true, glowing: false },
  ];

  const displayedCategories = isExpanded ? allCategories : allCategories.slice(0, 7);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % banners.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [banners.length]);

  const handleAccountLogin = () => router.push('/login');

  return (
    <div className="w-full mx-auto space-y-4">
      <style jsx>{`
        @keyframes glowing-effect {
          0% { box-shadow: 0 0 0 0 rgba(13, 92, 145, 0.6); }
          70% { box-shadow: 0 0 0 10px rgba(13, 92, 145, 0); }
          100% { box-shadow: 0 0 0 0 rgba(13, 92, 145, 0); }
        }
        .animate-glow {
          animation: glowing-effect 2s infinite cubic-bezier(0.4, 0, 0.6, 1);
        }
      `}</style>

      <div>
        <div className="relative w-full aspect-[16/9] overflow-hidden rounded-xl bg-stone-100">
          {banners.map((banner, index) => {
            const isActive = index === currentIndex;
            return (
              <div
                key={banner._id || index}
                aria-hidden={!isActive}
                className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                  isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                }`}
              >
                <Link href={banner.linkUrl || '#'} className="block w-full h-full relative" tabIndex={isActive ? undefined : -1}>
                  <PublicImage
                    src={banner.imageUrl}
                    variant="banner"
                    alt={banner.title || 'Hero Banner'}
                    width={900}
                    height={506}
                    loading={index === 0 ? 'eager' : 'lazy'}
                    fetchPriority={index === 0 ? 'high' : 'low'}
                    className="absolute inset-0 h-full w-full object-cover object-center"
                  />
                </Link>
              </div>
            );
          })}
        </div>

        {banners.length > 1 && (
          <div className="flex justify-center items-center gap-1 mt-2">
            {banners.map((_, idx) => {
              const isActive = idx === currentIndex;
              return (
                <button
                  key={idx}
                  onClick={() => setCurrentIndex(idx)}
                  className={`transition-all duration-300 ${
                    isActive ? 'w-6 h-2 bg-amber-700 rounded-full' : 'w-2 h-2 bg-stone-300 hover:bg-amber-500 rounded-full'
                  }`}
                  aria-label={`Slide ${idx + 1}`}
                  aria-pressed={isActive}
                />
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-stone-200 bg-white p-3">
        <h3 className="text-sm sm:text-base font-extrabold text-gray-900 mb-4 tracking-tight">
          Raih Keberkahan Dihari Ini!
        </h3>

        <div className="grid grid-cols-4 gap-y-4 gap-x-2 text-center">
          {displayedCategories.map((cat, index) => {
            if (cat.isAuthBtn) {
              return (
                <button
                  key={index}
                  onClick={() => setShowAuthModal(true)}
                  className="group flex flex-col items-center focus:outline-none cursor-pointer"
                >
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-slate-50 border border-gray-200 shadow-sm flex items-center justify-center overflow-hidden transition-transform group-hover:scale-105 group-active:scale-95 relative">
                    <Image src={cat.icon} alt={cat.name} width={64} height={64} className="w-full h-full object-cover" />
                  </div>
                  <span className="text-[11px] sm:text-xs font-bold text-gray-700 mt-2 tracking-tight group-hover:text-[#0d5c91] leading-tight">
                    {cat.name}
                  </span>
                </button>
              );
            }

            return (
              <Link key={index} href={cat.href} className="group flex flex-col items-center">
                <div
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-slate-50 border border-gray-200 shadow-sm flex items-center justify-center overflow-hidden transition-transform group-hover:scale-105 group-active:scale-95 relative ${
                    cat.glowing ? 'animate-glow ring-2 ring-sky-400' : ''
                  }`}
                >
                  <Image src={cat.icon} alt={cat.name} width={64} height={64} className="w-full h-full object-cover" />
                </div>
                <span className="text-[11px] sm:text-xs font-bold text-gray-700 mt-2 tracking-tight group-hover:text-[#0d5c91] leading-tight">
                  {cat.name}
                </span>
              </Link>
            );
          })}

          {!isExpanded && (
            <button
              onClick={() => setIsExpanded(true)}
              className="group flex flex-col items-center focus:outline-none cursor-pointer"
            >
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-slate-50 border border-gray-200 shadow-sm flex items-center justify-center overflow-hidden transition-transform group-hover:scale-105 group-active:scale-95 relative">
                <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </div>
              <span className="text-[11px] sm:text-xs font-bold text-gray-700 mt-2 tracking-tight group-hover:text-[#0d5c91]">
                Lainnya
              </span>
            </button>
          )}

          {isExpanded && (
            <button
              onClick={() => setIsExpanded(false)}
              className="group flex flex-col items-center focus:outline-none cursor-pointer"
            >
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-slate-50 border border-gray-200 shadow-sm flex items-center justify-center overflow-hidden transition-transform group-hover:scale-105 group-active:scale-95 relative">
                <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="text-[11px] sm:text-xs font-bold text-gray-700 mt-2 tracking-tight group-hover:text-[#0d5c91]">
                Tutup
              </span>
            </button>
          )}
        </div>
      </div>

      {/* ================= MODAL PENDAFTARAN / LOGIN AKUN ================= */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 text-left space-y-5">
            <button
              onClick={() => setShowAuthModal(false)}
              className="absolute top-3.5 right-3.5 text-slate-400 hover:text-slate-600 bg-slate-100 hover:bg-slate-200 p-1.5 rounded-full transition cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-2 pt-1">
              <div className="w-12 h-12 bg-sky-50 text-[#0d5c91] rounded-full flex items-center justify-center mx-auto shadow-inner">
                <UserPlus className="w-6 h-6" />
              </div>
              <h4 className="text-base sm:text-lg font-extrabold text-gray-900 tracking-tight">
                Gabung Member Islami.id
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Informasi akun dapat diakses melalui halaman masuk. Layanan donasi dan riwayat masih dalam pemeliharaan.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <button
                onClick={handleAccountLogin}
                className="w-full bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold text-xs sm:text-sm py-3 px-4 rounded-xl transition shadow-xs flex items-center justify-center gap-3 cursor-pointer"
              >
                <ArrowRight className="w-5 h-5" />
                <span>Masuk ke akun ISLAMI</span>
              </button>

              <div className="flex items-center gap-2 text-[10px] text-slate-400 justify-center pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Periksa ketersediaan layanan akun</span>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}