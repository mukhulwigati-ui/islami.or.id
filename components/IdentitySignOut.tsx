"use client";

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
      const { error } = await supabase.auth.signOut();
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
      <button type="button" disabled={busy} onClick={signOut} className="rounded-lg border border-stone-300 px-4 py-2 font-semibold">{busy ? "Memproses…" : "Keluar"}</button>
      {error && <p role="status">Belum berhasil keluar; silakan coba kembali.</p>}
    </>
  );
}
