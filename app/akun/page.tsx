import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {googleAccountAvatar} from "@/lib/account-avatar.mjs";
import AccountHub, { type ProfileState } from "@/components/AccountHub";
import { getProfileDisplayConfig, normalizeDisplayName } from "@/lib/profile-display.mjs";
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
  // Optional display-name read is separately gated and scoped to exact own id.
  // No donations, fundraiser, phone or role metadata is consulted.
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

  let profile: ProfileState = {status:"disabled"};
  if (getProfileDisplayConfig()) {
    try {
      const { data, error: profileError } = await supabase.from("profiles").select("name").eq("id",user.id).maybeSingle();
      profile = !profileError && data ? {status:"ready",name:normalizeDisplayName(data.name) ?? ""} : {status:"unavailable"};
    } catch { profile = {status:"unavailable"}; }
  }
  return <AccountHub avatarUrl={googleAccountAvatar(user)} email={user.email} profile={profile} url={config.url} anonKey={config.key}/>;
}
