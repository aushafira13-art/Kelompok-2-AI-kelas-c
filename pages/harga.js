import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getCurrentUser } from '../src/lib/sessionSync';

const PLANS = [
  {
    id: 'gratis',
    name: 'Gratis',
    price: 'Rp0',
    note: 'seumur hidup',
    features: [
      'Placement test adaptif',
      'Estimasi skor + peta kelemahan',
      'Latihan harian 10 soal per hari',
    ],
    cta: 'Mulai gratis',
    href: '/latihan',
    kind: 'free',
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 'Rp39.000',
    note: '/bulan',
    features: [
      'Latihan harian tanpa batas 10 soal per sesi',
      'Prediksi skor lebih rinci',
      'Target tracker dan progres lengkap',
    ],
    cta: 'Pilih Pro',
    href: '/bayar?paket=pro',
    kind: 'plan',
  },
  {
    id: 'sprint',
    name: 'Sprint',
    price: 'Rp69.000',
    note: 'akses 30 hari',
    features: [
      'Akses 30 hari',
      'Latihan harian tanpa batas',
      'Prioritas dukungan',
    ],
    cta: 'Pilih Sprint',
    href: '/bayar?paket=sprint',
    kind: 'plan',
  },
  {
    id: 'institusi',
    name: 'Institusi',
    price: 'Hubungi kami',
    note: 'untuk kampus, kursus, atau tim',
    features: [
      'Kelas atau grup',
      'Kurikulum khusus',
      'Laporan perkembangan',
    ],
    cta: 'Hubungi kami',
    href: 'mailto:halo@stoefl.test?subject=Paket%20Institusi',
    kind: 'contact',
  },
];

export default function Harga() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((data) => {
        if (active) setUser(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function checkoutHref(plan) {
    if (loading || !user) return '/login';
    return `/bayar?paket=${plan.id}`;
  }

  const currentPlan = user
    ? user.plan === 'pro'
      ? 'Pro'
      : user.plan === 'sprint'
        ? 'Sprint'
        : 'Gratis'
    : 'Gratis';

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <Head>
        <title>Harga | STOEFL</title>
      </Head>

      <main className="mx-auto max-w-6xl px-4">
        <section className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-4 py-1.5 text-sm font-medium text-indigo-700">
            <span className="text-base">💳</span>
            Paket dan harga
          </span>
          <h1 className="mx-auto mt-4 max-w-2xl text-3xl font-extrabold leading-tight text-slate-900 sm:text-4xl">
            Pilih paket yang sesuai dengan kebutuhanmu
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600 sm:text-base">
            Mulai dari paket gratis, atau naik ke Pro dan Sprint untuk latihan
            tanpa batas 10 soal per sesi.
          </p>

          <div className="mx-auto mt-4 max-w-3xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
            MODE DEMO, tidak ada pembayaran sungguhan.
            <span className="font-normal text-amber-800">
              {' '}
              Semua pembelian di halaman ini hanya simulasi.
            </span>
          </div>

          {!loading && user && (
            <p className="mt-3 text-sm text-slate-600">
              Anda sedang menggunakan paket <strong>{currentPlan}</strong>.
            </p>
          )}
        </section>

        <section className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((plan) => {
            const isPlan = plan.kind === 'plan';
            const href = isPlan ? checkoutHref(plan) : plan.href;
            const locked = isPlan && (loading || !user);

            return (
              <div
                key={plan.id}
                className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm ${
                  plan.id === 'sprint'
                    ? 'border-indigo-300 ring-1 ring-indigo-200'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900">{plan.name}</h2>
                  {isPlan && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      MODE DEMO
                    </span>
                  )}
                </div>

                <p className="mt-3 text-3xl font-extrabold text-indigo-600">
                  {plan.price}
                </p>
                {plan.note && (
                  <p className="text-sm font-medium text-slate-600">{plan.note}</p>
                )}

                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <span className="text-indigo-600">•</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-5">
                  {plan.kind === 'contact' ? (
                    <a
                      href={plan.href}
                      className="block rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      {plan.cta}
                    </a>
                  ) : plan.kind === 'free' ? (
                    <Link
                      href={plan.href}
                      className="block rounded-xl bg-slate-900 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-slate-800"
                    >
                      {plan.cta}
                    </Link>
                  ) : (
                    <>
                      <Link
                        href={href}
                        aria-disabled={locked}
                        className={`block rounded-xl px-4 py-2.5 text-center text-sm font-semibold text-white transition ${
                          locked
                            ? 'cursor-not-allowed bg-slate-400'
                            : 'bg-indigo-600 hover:bg-indigo-700'
                        }`}
                      >
                        {plan.cta}
                      </Link>
                      {!loading && !user && (
                        <p className="mt-2 text-center text-xs text-slate-500">
                          Belum masuk? Masuk dulu untuk membeli.
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        <p className="mt-8 text-center text-xs text-slate-500">
          Pertanyaan tentang paket institusi? Email{' '}
          <a href="mailto:halo@stoefl.test" className="font-medium text-indigo-700 underline">
            halo@stoefl.test
          </a>
          .
        </p>
      </main>
    </div>
  );
}