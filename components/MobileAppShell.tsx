"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, HeartHandshake, ReceiptText, Newspaper, UserRound } from "lucide-react";
import { activeMobileTab, isStudioPath, MOBILE_NAV_ITEMS, showMobileNavigation } from "@/lib/mobile-navigation";

const icons = {
  home: Home,
  program: HeartHandshake,
  donations: ReceiptText,
  news: Newspaper,
  account: UserRound,
};

export default function MobileAppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  if (isStudioPath(pathname)) return <>{children}</>;

  const showNav = showMobileNavigation(pathname);

  return (
    <div className={`islami-app-shell${showNav ? " islami-app-shell--with-nav" : ""}`}>
      {children}
      {showNav && (
        <nav className="islami-bottom-nav" aria-label="Navigasi utama">
          {MOBILE_NAV_ITEMS.map(item => {
            const Icon = icons[item.icon];
            const active = activeMobileTab(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={(("private" in item && item.private) || item.href.startsWith("https://")) ? false : undefined}
                aria-current={active ? "page" : undefined}
                className="islami-nav-item"
              >
                <Icon size={22} strokeWidth={active ? 2.4 : 1.8} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
