import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import IdentitySignOut from "@/components/IdentitySignOut";
import RestrictedServicePage from "@/components/RestrictedServicePage";
import { getIdentityConfig } from "@/lib/service-availability";

export const dynamic = "force-dynamic";

export default async function IdentityAccountPage() {
  const config = getIdentityConfig();
  if (!config) return <RestrictedServicePage account />;
  const cookieStore = await cookies();
  const supabase = createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      // Server Components cannot write cookies; the session refresh layer
      // and auth callback handle cookies. Never trust storage-only getSession().
      setAll: () => {},
    },
  });

  // The only authority is the authenticated, verified Supabase identity.
  // No profiles, donations, fundraiser, phone or role metadata is consulted.
  const { data: { user }, error } = await supabase.auth.getUser().catch(() => ({ data: { user: null }, error: true }));
  if (error || !user?.id) redirect("/login");

  if (!user.email || !user.email_confirmed_at) {
    return (
      <section className="mx-4 my-8 space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
        <h1 className="text-lg font-bold">Email akun belum terverifikasi</h1>
        <p>Verifikasi email terlebih dahulu untuk mengakses akun.</p>
        <IdentitySignOut url={config.url} anonKey={config.key} />
      </section>
    );
  }

  return (
    <section className="mx-4 my-8 space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
      <h1 className="text-xl font-bold text-stone-900">Akun ISLAMI</h1>
      <p className="text-sm font-semibold text-emerald-800">Identitas akun terverifikasi.</p>
      <p className="text-sm break-all text-stone-700">{user.email}</p>
      <p className="text-sm leading-relaxed text-stone-600">Riwayat donasi, perubahan profil dan layanan transaksi belum tersedia.</p>
      <IdentitySignOut url={config.url} anonKey={config.key} />
      <div><Link className="text-sm underline" href="/">Kembali ke beranda</Link></div>
    </section>
  );
}
