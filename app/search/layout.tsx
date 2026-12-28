import type { ReactNode } from "react";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Pencarian", robots: { index: false, follow: true, googleBot: { index: false, follow: true } } };
export default function SearchLayout({ children }: { children: ReactNode }) { return children; }
