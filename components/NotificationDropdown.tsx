import { Bell } from "lucide-react";
import Link from "next/link";

export default function NotificationDropdown() {
  return (
    <Link href="/notifikasi" className="relative inline-flex p-2 text-white hover:text-sky-200" aria-label="Status layanan notifikasi">
      <Bell className="w-5 h-5" strokeWidth={2} />
    </Link>
  );
}
