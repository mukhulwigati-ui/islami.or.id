"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import Link from "next/link";
import type { IdentityConfig } from "@/lib/service-availability";

const CALLBACK_URL = "https://www.islami.or.id/auth/callback";

export default function IdentityOnlyLogin({ config }: { config: IdentityConfig }) {
  const supabase = useMemo(() => createBrowserClient(config.url, config.key), [config.url, config.key]);
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const authEmail = email.trim();
      if (mode === "register") {
        if (!config.signup) return;
        const { data, error } = await supabase.auth.signUp({
          email: authEmail,
          password,
          options: { emailRedirectTo: CALLBACK_URL },
        });
        if (error) throw Error("Registrasi belum berhasil.");
        // Do not claim registration or verified identity from a client-side
        // session or an unconfirmed address. Require a separate verified login.
        if (data.session) await supabase.auth.signOut();
        setPassword("");
        setMode("login");
        setMessage("Jika pendaftaran diterima, silakan cek email verifikasi sebelum masuk.");
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password });
      if (error) throw Error("Tidak dapat masuk.");
      setPassword("");
      // The server-side /akun page verifies the authenticated user; client
      // login success alone never grants access to data or financial services.
      router.replace("/akun");
      router.refresh();
    } catch {
      setMessage("Belum berhasil. Periksa email, kata sandi, atau status verifikasi; coba kembali nanti.");
    } finally {
      setBusy(false);
    }
  }

  async function googleLogin() {
    if (!config.google || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: CALLBACK_URL },
      });
      if (error) throw Error("Tidak dapat masuk.");
    } catch {
      setMessage("Masuk dengan Google belum berhasil. Silakan coba kembali.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-4 my-8 space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
      <h1 className="text-xl font-bold text-stone-900">{mode === "register" ? "Daftar akun ISLAMI" : "Masuk ke ISLAMI"}</h1>
      <p className="text-sm leading-relaxed text-stone-600">Akses identitas akun saja. Riwayat donasi, profil lengkap dan transaksi belum tersedia.</p>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold">
          Alamat email
          <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="mt-1 block w-full rounded-lg border border-stone-300 px-3 py-3" />
        </label>
        <label className="block text-sm font-semibold">
          Kata sandi
          <input type="password" required minLength={mode === "register" ? 8 : undefined} autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} className="mt-1 block w-full rounded-lg border border-stone-300 px-3 py-3" />
        </label>
        <button disabled={busy} type="submit" className="w-full rounded-lg bg-[#4a2e1b] px-4 py-3 font-bold text-white disabled:opacity-60">{busy ? "Memproses…" : mode === "register" ? "Daftar" : "Masuk"}</button>
      </form>
      {config.google && <button disabled={busy} onClick={googleLogin} type="button" className="w-full rounded-lg border border-stone-300 px-4 py-3 font-bold">Masuk dengan Google</button>}
      {config.signup && <button disabled={busy} type="button" className="text-sm font-semibold text-[#946217] underline" onClick={() => { setMode(mode === "login" ? "register" : "login"); setMessage(""); setPassword(""); }}>{mode === "login" ? "Daftar akun baru" : "Sudah punya akun? Masuk"}</button>}
      {message && <p role="status" className="rounded-lg bg-stone-50 p-3 text-sm">{message}</p>}
      <Link href="/" className="block text-sm font-semibold text-stone-600">Kembali ke beranda</Link>
    </section>
  );
}
