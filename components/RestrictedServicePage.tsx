import Link from "next/link";

export default function RestrictedServicePage({ account = false }: { account?: boolean }) {
  return (
    <section className="mx-4 my-8 space-y-4 rounded-2xl border border-stone-200 bg-white p-5 text-center" role="status">
      <h1 className="text-lg font-bold text-stone-900">
        {account ? "Layanan akun sedang dipelihara" : "Layanan sementara belum tersedia"}
      </h1>
      <p className="text-sm leading-relaxed text-stone-600">
        Informasi dan program kebaikan masih dapat dibaca. Data akun dan transaksi dilindungi sampai pemeriksaan keamanan selesai.
      </p>
      <Link href="/" className="inline-block rounded-lg bg-[#4a2e1b] px-4 py-2 font-semibold text-white">Kembali ke beranda</Link>
      <div><Link href="/bantuan" className="text-sm font-semibold text-[#946217] underline">Pusat bantuan</Link></div>
    </section>
  );
}
