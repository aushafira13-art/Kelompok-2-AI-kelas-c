'use client';

import { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from 'recharts';

export default function Dashboard() {
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [target, setTarget] = useState(450);
  const [streak, setStreak] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const rawResult = localStorage.getItem('stoefl_result');
    const rawHistory = localStorage.getItem('stoefl_history');
    const rawTarget = localStorage.getItem('stoefl_target');

    if (rawResult) {
      try {
        setResult(JSON.parse(rawResult));
      } catch (e) {
        setResult(null);
      }
    }
    if (rawHistory) {
      try {
        setHistory(JSON.parse(rawHistory));
      } catch (e) {
        setHistory([]);
      }
    }
    if (rawTarget) {
      try {
        setTarget(parseInt(rawTarget, 10));
      } catch (e) {
        setTarget(450);
      }
    } else {
      localStorage.setItem('stoefl_target', '450');
    }
    const rawStreak = localStorage.getItem('stoefl_streak');
    if (rawStreak) {
      try {
        setStreak(JSON.parse(rawStreak));
      } catch (e) {
        setStreak(null);
      }
    }
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-600">Memuat dashboard...</p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
        <div className="max-w-md text-center">
          <span className="text-6xl">📊</span>
          <h1 className="mt-4 text-2xl font-bold text-slate-800">
            Belum ada hasil tes
          </h1>
          <p className="mt-2 text-slate-600">
            Kerjakan placement test terlebih dahulu untuk melihat estimasi skor
            dan peta kelemahan.
          </p>
          <a
            href="/placement"
            className="mt-6 inline-block rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
          >
            Mulai Placement Test
          </a>
        </div>
      </div>
    );
  }

  const { scoreRange, theta } = result;
  const lastAnswers = result.answers || [];
  const allHistory = history;

  // Hitung selisih ke target
  const diff = target - scoreRange.min;

  // Total soal yang pernah dijawab
  const totalSoalDone = allHistory.reduce((sum, h) => sum + (h.jumlahSoal || 0), 0);

  // Streak
  const streakCount = streak ? streak.streak || 0 : 0;
  const pemula = totalSoalDone >= 18;
  const konsisten = streakCount >= 3;
  const siapTempur = totalSoalDone >= 60;

  // Siap ikut tes resmi: batas bawah >= target + 15 && totalSoalDone >= 60
  const canTakeOfficial = scoreRange.min >= target + 15 && totalSoalDone >= 60;

  // --- Gerak (progress) data ---
  const chartData = allHistory.map((h) => ({
    tanggal: new Date(h.tanggal).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
    }),
    min: h.min,
    max: h.max,
  }));

  // --- Peta kelemahan per topik dari hasil terakhir ---
  const topicMap = new Map();
  lastAnswers.forEach((a) => {
    if (!topicMap.has(a.topic)) {
      topicMap.set(a.topic, { total: 0, correct: 0 });
    }
    topicMap.get(a.topic).total += 1;
    if (a.correct) topicMap.get(a.topic).correct += 1;
  });
  const topicData = Array.from(topicMap.entries()).map(([topic, data]) => ({
    topic,
    pct: Math.round((data.correct / data.total) * 100),
  }));
  const sortedTopicData = [...topicData].sort((a, b) => a.pct - b.pct);

  const colors = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#ec4899'];

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="mx-auto max-w-6xl px-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Dashboard</h1>
            <p className="text-sm text-slate-500">
              Evaluasi estimasi skor dan progres belajarmu
            </p>
          </div>
          {/* Target input */}
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-slate-600">
              Target skor:
            </label>
            <input
              type="number"
              value={target}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                const newTarget = Number.isFinite(val) ? val : 450;
                localStorage.setItem('stoefl_target', String(newTarget));
                setTarget(newTarget);
              }}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Garis selisih target vs estimasi */}
        {scoreRange && (
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-sm text-slate-500">Estimasi skor:</span>
              <span className="text-2xl font-bold text-slate-800">
                {scoreRange.min} - {scoreRange.max}
              </span>
              <span className="text-sm text-slate-500">(theta {theta.toFixed(2)})</span>
            </div>
            <div className="text-sm text-slate-600">
              {scoreRange.min >= target ? (
                <span className="font-semibold text-emerald-600">
                  Sudah di atas target (+{scoreRange.min - target})
                </span>
              ) : (
                <span className="font-semibold text-red-600">
                  Kurang {target - scoreRange.min} poin dari target
                </span>
              )}
            </div>
          </div>
        )}

        {/* Indikator kesiapan */}
        <div
          className={`mt-4 rounded-xl p-4 ${
            canTakeOfficial
              ? 'bg-emerald-50 border border-emerald-200'
              : 'bg-amber-50 border border-amber-200'
          }`}
        >
          {canTakeOfficial ? (
            <p className="text-sm font-semibold text-emerald-700">
              ✅ Siap ikut tes resmi
            </p>
          ) : (
            <p className="text-sm font-semibold text-amber-700">
              ❌ Belum siap
            </p>
          )}
          <p className="text-xs text-slate-600 mt-1">
            {canTakeOfficial
              ? 'Semua syarat terpenuhi.'
              : `Batas bawah skor ${scoreRange.min} >= ${target + 15} (${scoreRange.min >= target + 15 ? 'ya' : 'tidak'})\nTotal soal ${totalSoalDone} >= 60 (${totalSoalDone >= 60 ? 'ya' : 'tidak'}).`}
          </p>
        </div>

        {/* Streak & Badges */}
        <div className="mt-6 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔥</span>
            <span className="text-xl font-bold">Streak</span>
            <span className="text-xl font-bold text-indigo-600">{streakCount} hari</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${pemula ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'}`}>
              Pemula
            </span>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${konsisten ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'}`}>
              Konsisten
            </span>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${siapTempur ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'}`}>
              Siap Tempur
            </span>
          </div>
        </div>
        <div className="mt-6 flex flex-col gap-6">
          {/* Grafik progres */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-800 mb-3">
              Progres skor
            </h2>
            {chartData.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada riwayat tes.</p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={chartData}>
                  <XAxis
                    dataKey="tanggal"
                    tick={{ fontSize: 11 }}
                    interval={0}
                    angle={-45}
                    textAnchor="end"
                  />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => `${value}`}
                    labelFormatter={(label) => label}
                  />
                  <Line
                    type="monotone"
                    dataKey="min"
                    stroke="#6366f1"
                    name="Min"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="max"
                    stroke="#f59e0b"
                    name="Max"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Peta kelemahan per topik */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-800 mb-3">
              Peta kelemahan per topik
            </h2>
            {sortedTopicData.length === 0 ? (
              <p className="text-sm text-slate-500">
                Belum ada data topik dari hasil tes.
              </p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sortedTopicData}>
                    <XAxis
                      dataKey="topic"
                      tick={{ fontSize: 11 }}
                      interval={0}
                      angle={-35}
                      textAnchor="end"
                      height={70}
                    />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip
                      formatter={(value) => `${value}%`}
                      labelFormatter={(label) => `Kosakata: ${label}`}
                    />
                    <Bar
                      dataKey="pct"
                      radius={[4, 4, 0, 0]}
                      name="Persentase"
                      maxBarSize={30}
                    >
                      {sortedTopicData.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={idx % 2 === 0 ? '#6366f1' : '#8b5cf6'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Disclaimer */}
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          ⚠️ Ini estimasi, bukan jaminan hasil tes resmi.
        </div>

        {/* Tombol ulangi dan dashboard */}
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            onClick={() => {
              localStorage.removeItem('stoefl_result');
              localStorage.removeItem('stoefl_history');
              window.location.href = '/placement';
            }}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Ulangi tes
          </button>
          <a
            href="/placement"
            className="rounded-xl bg-indigo-600 px-5 py-2 font-semibold text-white hover:bg-indigo-700"
          >
            Mulai tes lagi
          </a>
          <a
            href="/latihan"
            className="rounded-xl border border-slate-300 bg-white px-5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Latihan Harian
          </a>
        </div>
      </div>
    </div>
  );
}
