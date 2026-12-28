import type { ReactNode } from "react";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata("Pengaturan");

export default function PrivateLayout({ children }: { children: ReactNode }) {
  return children;
}
