"use client";

import { LogOut } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

export default function IdentitySignOut({ url, anonKey }: { url: string; anonKey: string }) {
  const supabase = useMemo(() => createBrowserClient(url, anonKey), [url, anonKey]);
  const router = useRouter();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    setError(false);
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      router.replace("/login");
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" disabled={busy} onClick={signOut} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-800 disabled:opacity-50"><LogOut size={17} aria-hidden="true"/>{busy ? "Memproses…" : "Keluar dari akun"}</button>
      {error && <p role="status">Belum berhasil keluar; silakan coba kembali.</p>}
    </>
  );
}
