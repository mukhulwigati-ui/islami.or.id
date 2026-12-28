import Link from "next/link";

export default function ThankYouPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-12">
      <section className="space-y-4 border border-slate-200 bg-white p-6 text-center">
        <h1 className="text-xl font-bold text-slate-900">Periksa status donasi Anda</h1>
        <p className="text-sm text-slate-700">Halaman ini tidak dapat memastikan pembayaran. Jangan melakukan pembayaran ulang sebelum status transaksi diperiksa melalui riwayat donasi atau bantuan resmi islami.or.id.</p>
        <Link href="/donasi-saya" className="block bg-sky-800 p-3 text-sm font-semibold text-white">Riwayat donasi</Link>
        <Link href="/bantuan" className="block text-sm font-semibold text-sky-800">Pusat bantuan</Link>
      </section>
    </main>
  );
}
