import Link from "next/link";
import { BadgeCheck, BookOpen, ChevronRight, CircleHelp, Clock3, HeartHandshake, LockKeyhole, Mail, ReceiptText, ShieldCheck, Store, UserRound } from "lucide-react";
import IdentitySignOut from "./IdentitySignOut";
import AccountProfileEditor from "./AccountProfileEditor";

export type ProfileState = {status:"ready";name:string} | {status:"unavailable"|"disabled"};
type Props = {email:string;profile:ProfileState;url:string;anonKey:string};
const publicLinks = [
  {label:"Jelajahi program kebaikan",detail:"Informasi program dan kegiatan ISLAMI",href:"/program",Icon:HeartHandshake},
  {label:"Berita, artikel & laporan",detail:"Baca informasi terbaru",href:"https://berita.islami.or.id/",Icon:BookOpen},
  {label:"Pusat bantuan",detail:"Panduan penggunaan dan pertanyaan umum",href:"/bantuan",Icon:CircleHelp},
  {label:"Kebijakan privasi",detail:"Ketahui cara data akun dilindungi",href:"/kebijakan-privasi",Icon:ShieldCheck},
  {label:"Hubungi ISLAMI",detail:"Informasi kontak resmi",href:"/kontak",Icon:Mail},
];
const closedServices = [
  {label:"Riwayat donasi", detail:"Riwayat sedang diverifikasi agar data tetap akurat.",Icon:HeartHandshake},
  {label:"Kuitansi donasi",detail:"Dokumen transaksi belum dapat diakses.",Icon:ReceiptText},
  {label:"Program fundraiser",detail:"Layanan mitra belum tersedia.",Icon:Store},
];
function initials(name:string){
  const words=name.trim().split(/\s+/u).filter(Boolean);
  return words.length>=2?words.slice(0,2).map(word=>Array.from(word)[0]).join("").toUpperCase():Array.from(words[0]||"SI").slice(0,2).join("").toUpperCase();
}
export default function AccountHub({email,profile,url,anonKey}:Props){
  const displayName=profile.status==="ready"&&profile.name?profile.name:"Sahabat ISLAMI";
  return <main className="min-h-screen space-y-4 bg-slate-50 px-4 pb-24 pt-5">
    <header className="flex items-center justify-between">
      <div><p className="text-[11px] font-semibold uppercase tracking-[.17em] text-[#0d5c91]">Ruang pribadi</p><h1 className="text-xl font-extrabold text-slate-900">Akun saya</h1></div>
      <span className="rounded-full bg-sky-100 p-2 text-[#0d5c91]"><UserRound size={20} aria-hidden="true"/></span>
    </header>
    <section aria-label="Identitas akun" className="overflow-hidden rounded-2xl border border-sky-100 bg-white shadow-sm">
      <div className="bg-gradient-to-br from-[#0d5c91] to-[#073b66] px-4 py-5 text-white">
        <div className="flex items-center gap-3">
          <div aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/15 text-lg font-extrabold">{initials(displayName)}</div>
          <div className="min-w-0"><p className="text-xs font-medium text-sky-100">Selamat datang,</p><h2 className="break-words text-lg font-extrabold">{displayName}</h2><span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-1 text-[11px] font-semibold"><BadgeCheck size={14} aria-hidden="true"/> Email terverifikasi</span></div>
        </div>
      </div>
      <div className="space-y-3 px-4 py-4">
        <div className="flex items-start gap-2.5"><Mail size={17} className="mt-0.5 shrink-0 text-sky-700" aria-hidden="true"/><div className="min-w-0"><p className="text-[11px] font-medium text-slate-500">Alamat email</p><p className="break-all text-sm font-semibold text-slate-800">{email}</p></div></div>
        {profile.status==="ready"?<AccountProfileEditor initialName={profile.name}/>:<p className="text-xs leading-relaxed text-slate-500">{profile.status==="unavailable"?"Profil belum dapat dimuat. Identitas email tetap terverifikasi.":"Pengubahan profil belum tersedia."}</p>}
      </div>
    </section>
    <section aria-labelledby="activity-title" className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="px-4 pb-2 pt-4"><h2 id="activity-title" className="text-sm font-extrabold text-slate-900">Aktivitas kebaikan</h2><p className="mt-1 flex items-center gap-1.5 text-[11px] text-amber-800"><Clock3 size={13} aria-hidden="true"/> Layanan dalam pemeliharaan</p></div>
      <ul className="divide-y divide-slate-100 px-4">{closedServices.map(({label,detail,Icon})=><li key={label} className="flex items-center gap-3 py-3"><span className="rounded-xl bg-slate-100 p-2 text-slate-500"><Icon size={19} aria-hidden="true"/></span><div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-slate-700">{label}</h3><p className="mt-0.5 text-xs text-slate-500">{detail}</p></div><LockKeyhole size={15} className="shrink-0 text-slate-400" aria-label="Belum tersedia"/></li>)}</ul>
    </section>
    <section aria-labelledby="service-title" className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <h2 id="service-title" className="px-4 pb-1 pt-4 text-sm font-extrabold text-slate-900">Layanan & bantuan</h2>
      <ul className="divide-y divide-slate-100 px-4">{publicLinks.map(({label,detail,href,Icon})=><li key={href}><Link href={href} className="flex min-h-14 items-center gap-3 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"><span className="rounded-xl bg-sky-50 p-2 text-[#0d5c91]"><Icon size={19} aria-hidden="true"/></span><div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-slate-800">{label}</h3><p className="mt-0.5 text-xs text-slate-500">{detail}</p></div><ChevronRight size={17} className="shrink-0 text-slate-400" aria-hidden="true"/></Link></li>)}</ul>
    </section>
    <section aria-label="Sesi akun" className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><IdentitySignOut url={url} anonKey={anonKey}/><p className="text-center text-[11px] text-slate-500">Keluar dari sesi di perangkat ini.</p></section>
  </main>;
}
