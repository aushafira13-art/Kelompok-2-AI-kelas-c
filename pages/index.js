'use client';

import { useEffect, useState } from 'react';
import { questions } from '../src/lib/questions';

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
          STOEFL adalah alat latihan, bukan penyelenggara tes resmi dan tidak menerbitkan sertifikat. Skor hanya estimasi.
        </div>
      </footer>
    </div>
  );
}
