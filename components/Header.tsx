// components/Header.tsx
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Search } from 'lucide-react';
import NotificationDropdown from './NotificationDropdown';

export default function Header() {
  const [searchQuery, setSearchQuery] = useState('');
  const router = useRouter();
  const pathname = usePathname();

  // 🚀 SEMBUNYIKAN HEADER UTAMA SAAT BERADA DI HALAMAN DETAIL CAMPAIGN
  if (pathname.startsWith('/campaign/')) {
    return null;
  }

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header className="islami-app-header sticky top-0 z-30 w-full bg-white text-stone-800 border-b border-stone-200">
      {/* Container utama dikunci di max-w-md agar sejajar presisi dengan konten app mobile */}
      <div className="mx-auto px-4 h-[60px] flex items-center justify-between gap-3">
        
        {/* 1. Logo Yayasan */}
        <Link href="/" className="flex items-center shrink-0">
          <div className="relative h-7 w-auto flex items-center overflow-hidden">
            <picture className="h-full">
              <source type="image/webp" srcSet="/images/logo-islami-384.webp" />
              <img
                src="/images/logo-islami.png"
                width={3780}
                height={940}
                alt="Logo islami.or.id"
                className="h-full w-auto object-contain"
              />
            </picture>
          </div>
        </Link>

        {/* 2. Search Bar Rounded (Pill Shape) dengan Warna Baru */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-0">
          <div className="relative flex items-center w-full">
            <Search className="absolute left-3.5 w-4 h-4 text-stone-500 pointer-events-none stroke-[2.2]" />
            <input
              type="search"
              aria-label="Cari program atau artikel"
              placeholder="Cari program"
              className="w-full min-w-0 bg-stone-50 border border-stone-200 text-stone-900 text-sm pl-9 pr-3 h-9 rounded-lg placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-[#c59b27]/60 transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </form>

        {/* 3. Komponen Dropdown Notifikasi */}
        <NotificationDropdown />

      </div>
    </header>
  );
}