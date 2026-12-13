import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getCurrentUser } from '../src/lib/sessionSync';
import { PLANS } from '../src/lib/plans';
import { CONTACT_EMAIL } from '../src/lib/site';

const planKeys = ['free', 'pro', 'sprint'];

const planCards = [
  {
    key: 'free',
    plan: PLANS.free,
    kind: 'free',
    cta: 'Mulai gratis',
    href: '/latihan',
    note: 'seumur hidup',
  },
  {
    key: 'pro',
    plan: PLANS.pro,
    kind: 'plan',
    cta: 'Pilih Pro',
    note: '/bulan',
  },
  {
    key: 'sprint',
    plan: PLANS.sprint,
    kind: 'plan',
    cta: 'Pilih Sprint',
    note: `akses ${PLANS.sprint.durationDays} hari`,
  },
  {
    key: 'institusi',
    plan: null,
    kind: 'contact',
    cta: 'Hubungi kami',
    href: 'mailto:halo@stoefl.test?subject=Paket%20Institusi',
    note: 'untuk kampus, kursus, atau tim',
    features: ['Kelas atau grup', 'Kurikulum khusus', 'Laporan perkembangan'],
  },
];

function formatPrice(price) {
  return price === 0 ? 'Rp0' : `Rp${price.toLocaleString('id-ID')}`;
}

function planFeatures(plan) {
  return [
    `Latihan harian ${
      plan.practicePerDay === null ? 'tanpa batas' : `${plan.practicePerDay} soal/hari`
    }`,
    `Penjelasan AI ${plan.explainPerDay} per hari`,
    `Listening ${plan.listening === 'full' ? 'seluruh set' : '1 set contoh'}`,
    `Coach AI ${plan.coachPerDay} pesan per hari`,
  ];
}

const comparisonRows = [
  {
    label: 'Latihan per hari',
    values: planKeys.map((key) => {
      const value = PLANS[key].practicePerDay;
      return value === null ? 'Tanpa batas' : `${value} soal/hari`;
    }),
  },
  {
    label: 'Penjelasan AI per hari',
    values: planKeys.map((key) => `${PLANS[key].explainPerDay}`),
  },
  {
    label: 'Coach AI per hari',
    values: planKeys.map((key) => `${PLANS[key].coachPerDay}`),
  },
  {
    label: 'Listening',
    values: planKeys.map((key) =>
      PLANS[key].listening === 'full' ? 'Seluruh set' : '1 set contoh',
    ),
  },
  {
    label: 'Akses/durasi',
    values: planKeys.map((key) =>
      PLANS[key].durationDays > 0 ? `${PLANS[key].durationDays} hari` : 'Gratis',
    ),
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

  function checkoutHref(key) {
    if (loading || !user) return '/login';
    return `/bayar?paket=${key}`;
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
          {planCards.map((card) => {
            const isPlan = card.kind === 'plan';
            const href = card.kind === 'free' ? card.href : checkoutHref(card.key);
            const locked = isPlan && (loading || !user);
            const price =
              card.kind === 'contact'
                ? 'Hubungi kami'
                : formatPrice(card.plan.price);
            const features =
              card.kind === 'contact'
                ? card.features
                : planFeatures(card.plan);

            return (
              <div
                key={card.key}
                className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm ${
                  card.key === 'sprint'
                    ? 'border-indigo-300 ring-1 ring-indigo-200'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-slate-900">
                    {card.kind === 'contact' ? 'Institusi' : card.plan.name}
                  </h2>
                  {isPlan && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      MODE DEMO
                    </span>
                  )}
                </div>

                <p className="mt-3 text-3xl font-extrabold text-indigo-600">
                  {price}
                </p>
                {card.note && (
                  <p className="text-sm font-medium text-slate-600">{card.note}</p>
                )}

                <ul className="mt-4 space-y-2 text-sm text-slate-600">
                  {features.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <span className="text-indigo-600">•</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto pt-5">
                  {card.kind === 'contact' ? (
                    <a
                      href={card.href}
                      className="block rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      {card.cta}
                    </a>
                  ) : card.kind === 'free' ? (
                    <Link
                      href={href}
                      className="block rounded-xl bg-slate-900 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-slate-800"
                    >
                      {card.cta}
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
                        {card.cta}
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

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Bandingskan semua fitur
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Perhatikan batas harian dan akses Listening untuk setiap paket.
          </p>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left">
                  <th className="py-2 pr-4 font-semibold text-slate-900">Fitur</th>
                  {planKeys.map((key) => (
                    <th
                      key={key}
                      className="py-2 pr-4 font-semibold text-slate-900"
                    >
                      {PLANS[key].name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr
                    key={row.label}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {row.label}
                    </td>
                    {row.values.map((value, index) => (
                      <td
                        key={planKeys[index]}
                        className="py-3 pr-4 text-slate-600"
                      >
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <p className="mt-8 text-center text-xs text-slate-500">
          Pertanyaan tentang paket institusi? Email{' '}
          <a href="mailto:halo@stoefl.test" className="font-medium text-indigo-700 underline">
            halo@stoefl.test
          </a>
          .
        </p>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto max-w-6xl px-4">
          <nav className="flex flex-wrap items-center justify-center gap-4 text-sm font-medium">
            <a href="/syarat" className="text-indigo-700 underline transition hover:text-indigo-800">Syarat</a>
            <a href="/privasi" className="text-indigo-700 underline transition hover:text-indigo-800">Privasi</a>
            <a href="/kontak" className="text-indigo-700 underline transition hover:text-indigo-800">Kontak</a>
          </nav>
          <p className="mt-3 text-center">
            Kontak:{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-indigo-700 underline transition hover:text-indigo-800">
              {CONTACT_EMAIL}
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
