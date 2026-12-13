'use client';

import { useEffect, useState } from 'react';
import { questions } from '../src/lib/questions';
import { PLANS } from '../src/lib/plans';
import { getCurrentUser } from '../src/lib/sessionSync';
import { CONTACT_EMAIL } from '../src/lib/site';

const pricingPlans = ['free', 'pro', 'sprint'].map((key) => ({
  key,
  plan: PLANS[key],
}));

function formatPrice(price) {
  return price === 0 ? 'Rp0' : `Rp${price.toLocaleString('id-ID')}`;
}

function pricingFeatures(plan) {
  return [
    `Latihan harian ${
      plan.practicePerDay === null ? 'tanpa batas' : `${plan.practicePerDay} soal/hari`
    }`,
    `Penjelasan AI ${plan.explainPerDay} per hari`,
    `Listening ${plan.listening === 'full' ? 'seluruh set' : '1 set contoh'}`,
    `Coach AI ${plan.coachPerDay} pesan per hari`,
  ];
}

function getScoreRange(source) {
  if (!source || typeof source !== 'object') return null;

  const range = source.scoreRange;
  const min = Number(range?.min ?? source.scoreMin ?? source.min ?? source.score_min);
  const max = Number(range?.max ?? source.scoreMax ?? source.max ?? source.score_max);

  if (Number.isFinite(min) && Number.isFinite(max)) {
    return { min, max };
  }

  return null;
}

export default function Home() {
  const [progress, setProgress] = useState(null);
  const [user, setUser] = useState(null);
  const structureCount = questions.filter((q) => q.section === 'structure').length;
  const readingCount = questions.filter((q) => q.section === 'reading').length;

  useEffect(() => {
    let active = true;

    function readStoredResult() {
      try {
        if (typeof window === 'undefined') return null;
        const raw = window.localStorage.getItem('stoefl_result');
        if (!raw) return null;
        return getScoreRange(JSON.parse(raw));
      } catch {
        return null;
      }
    }

    async function loadProgress() {
      const stored = readStoredResult();
      if (stored) {
        if (active) setProgress(stored);
        return;
      }

      try {
        const meRes = await fetch('/api/auth/me');
        if (!meRes.ok) return;

        const historyRes = await fetch('/api/history');
        if (!historyRes.ok) return;

        const data = await historyRes.json();
        const latest = data.latestSession || data.sessions?.[0] || null;
        const range = getScoreRange(latest);
        if (range && active) setProgress(range);
      } catch {
        if (active) setProgress(null);
      }
    }

    loadProgress();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((data) => {
        if (active) setUser(data);
      })
      .catch(() => {
        if (active) setUser(null);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <section className="bg-gradient-to-b from-white via-indigo-50/40 to-white">
        <div className="mx-auto max-w-4xl px-6 py-14 text-center sm:py-20">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Latihan TOEFL
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            Pilih latihan, dapat penjelasan Bahasa Indonesia, dan tanya Coach AI kapan saja.
          </p>
        </div>
      </section>

      {/* Mulai dari tes awal */}
      <section className="bg-white py-10 sm:py-14">
        <div className="mx-auto max-w-5xl px-6">
          <div className="rounded-3xl border border-indigo-100 bg-indigo-50/60 p-6 sm:p-10">
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Mulai dari tes awal
            </h2>
            <p className="mt-3 max-w-2xl text-slate-600">
              Tes awal 18 soal adaptif untuk melihat kelemahanmu sebelum mulai latihan.
            </p>
            <a
              href="/placement"
              className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:w-auto"
            >
              Coba Placement Test Gratis
            </a>
          </div>
        </div>
      </section>

      {/* Pilih kategori */}
      <section className="bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">Pilih kategori</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
            Pilih topik latihanmu.
          </p>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-semibold text-slate-900">
                  Structure &amp; Written Expression
                </h3>
                <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                  {`${structureCount} soal`}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                Grammar, tenses, dan kesalahan bahasa.
              </p>
              <a
                href="/latihan"
                className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 sm:w-auto"
              >
                Mulai latihan
              </a>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-semibold text-slate-900">
                  Reading Comprehension
                </h3>
                <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                  {`${readingCount} soal`}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                Pemahaman teks dan vocabulary.
              </p>
              <a
                href="/latihan"
                className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 sm:w-auto"
              >
                Mulai latihan
              </a>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-100 p-6 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-semibold text-slate-700">
                  Listening Comprehension
                </h3>
                <span className="shrink-0 rounded-full bg-white/70 px-2.5 py-1 text-xs font-medium text-slate-600">
                  Segera hadir
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                Audio dan pemahaman mendengarkan.
              </p>
              <p className="mt-2 text-xs text-slate-500">
                1 set contoh gratis, lengkap di Sprint
              </p>
              <button
                type="button"
                disabled
                className="mt-4 inline-flex w-full cursor-not-allowed items-center justify-center rounded-lg bg-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-500 sm:w-auto"
              >
                Mulai latihan
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Pilih paket */}
      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">Pilih paket</h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Mulai gratis, upgrade kapan saja.
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {pricingPlans.map((item) => {
              const plan = item.plan;
              const isSprint = item.key === 'sprint';
              const href =
                item.key === 'free'
                  ? '/placement'
                  : user
                    ? `/bayar?paket=${item.key}`
                    : '/login';

              return (
                <div
                  key={item.key}
                  className={`relative flex flex-col rounded-2xl border bg-white p-6 shadow-sm ${
                    isSprint
                      ? 'border-indigo-300 ring-1 ring-indigo-200'
                      : 'border-slate-200'
                  }`}
                >
                  {isSprint && (
                    <span className="absolute -top-3 left-6 rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white">
                      Paling lengkap
                    </span>
                  )}

                  <h3 className="text-lg font-semibold text-slate-900">
                    {plan.name}
                  </h3>
                  <p className="mt-3 text-2xl font-extrabold text-indigo-600">
                    {formatPrice(plan.price)}
                  </p>

                  <ul className="mt-4 space-y-2 text-sm text-slate-600">
                    {pricingFeatures(plan).map((feature) => (
                      <li key={feature} className="flex gap-2">
                        <span className="text-indigo-600">•</span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <a
                    href={href}
                    className={`mt-5 block rounded-xl px-4 py-2.5 text-center text-sm font-semibold text-white transition ${
                      item.key === 'free'
                        ? 'bg-slate-900 hover:bg-slate-800'
                        : 'bg-indigo-600 hover:bg-indigo-700'
                    }`}
                  >
                    {item.key === 'free'
                      ? 'Coba Placement Test'
                      : item.key === 'pro'
                        ? 'Pilih Pro'
                        : 'Pilih Sprint'}
                  </a>
                </div>
              );
            })}
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            MODE DEMO, belum ada pembayaran sungguhan
          </p>

          <div className="mt-4 text-center">
            <a
              href="/harga"
              className="text-sm font-semibold text-indigo-700 underline transition hover:text-indigo-800"
            >
              Bandingkan semua fitur
            </a>
          </div>
        </div>
      </section>

      {/* Pintasan */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-6">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">Cepat mulai</h2>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-slate-900">Latihan Harian</h3>
              <p className="mt-2 text-sm text-slate-600">
                Soal singkat dengan pengulangan soal yang pernah salah.
              </p>
              <a
                href="/latihan"
                className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 sm:w-auto"
              >
                Mulai latihan
              </a>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-slate-900">Coach AI</h3>
              <p className="mt-2 text-sm text-slate-600">
                Tanya apa saja soal belajar TOEFL.
              </p>
              <p className="mt-2 text-xs text-slate-500">
                3 pesan gratis per hari, penuh di Sprint
              </p>
              <a
                href="/coach"
                className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 sm:w-auto"
              >
                Tanya Coach AI
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Progres */}
      {progress && (
        <section className="bg-white py-6">
          <div className="mx-auto max-w-5xl px-6">
            <div className="flex flex-col gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-700">
                <span className="font-semibold text-slate-900">Skor estimasi terakhir:</span>{' '}
                {progress.min} - {progress.max}
              </p>
              <a
                href="/dashboard"
                className="inline-flex w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 sm:w-auto"
              >
                Lihat progres
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto max-w-5xl px-6 text-center text-sm text-slate-600">
          <p>
            STOEFL adalah alat latihan, bukan penyelenggara tes resmi dan tidak menerbitkan sertifikat. Skor hanya estimasi.
          </p>
          <nav className="mt-4 flex flex-wrap items-center justify-center gap-4">
            <a href="/syarat" className="font-medium text-indigo-700 underline transition hover:text-indigo-800">Syarat</a>
            <a href="/privasi" className="font-medium text-indigo-700 underline transition hover:text-indigo-800">Privasi</a>
            <a href="/kontak" className="font-medium text-indigo-700 underline transition hover:text-indigo-800">Kontak</a>
          </nav>
          <p className="mt-3">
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
