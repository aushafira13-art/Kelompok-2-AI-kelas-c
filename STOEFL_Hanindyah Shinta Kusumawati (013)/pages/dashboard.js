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
import { isPremium } from '../src/lib/plans';

function DailyActivityTable({ rows }) {
  const sorted = [...rows].sort((a, b) =>
    String(b.date).localeCompare(String(a.date))
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-lg font-semibold text-slate-800">
        Aktivitas harian
      </h2>
      {sorted.length === 0 ? (
        <p className="text-sm text-slate-500">Belum ada aktivitas harian.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-4 font-medium">Tanggal</th>
                <th className="py-2 font-medium">Jumlah soal</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => {
                const dateKey = String(row.date).slice(0, 10);
                const label = new Date(`${dateKey}T00:00:00`).toLocaleDateString(
                  'id-ID',
                  { day: '2-digit', month: 'long', year: 'numeric' }
                );
                return (
                  <tr
                    key={row.date}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="py-2 pr-4 text-slate-700">{label}</td>
                    <td className="py-2 font-medium text-slate-900">
                      {row.questionsAnswered}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function PlanSummary({ user }) {
  const active = isPremium(user);
  const planName =
    user.plan === 'pro' ? 'Pro' : user.plan === 'sprint' ? 'Sprint' : 'Gratis';
  const expiry = user.planExpiresAt ? new Date(user.planExpiresAt) : null;
  const expiryLabel =
    expiry && !Number.isNaN(expiry.getTime())
      ? expiry.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        })
      : '—';
  const status = active
    ? 'Premium aktif'
    : user.plan === 'free'
      ? 'Paket Gratis'
      : 'Paket tidak aktif';

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Paket
          </p>
          <p className="text-lg font-bold text-slate-900">{planName}</p>
          <p className={`text-sm ${active ? 'text-emerald-700' : 'text-slate-600'}`}>
            {status}
          </p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs text-slate-500">Tanggal berakhir</p>
          <p className="text-sm font-semibold text-slate-800">{expiryLabel}</p>
        </div>
        <a
          href="/harga"
          className="self-start rounded-xl border border-slate-300 px-4 py-2 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:self-auto"
        >
          Lihat paket
        </a>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [target, setTarget] = useState(450);
  const [streak, setStreak] = useState(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [dailyActivity, setDailyActivity] = useState([]);
  const [serverTopicData, setServerTopicData] = useState([]);
  const [serverTotal, setServerTotal] = useState(null);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
      let active = true;

      async function load() {
        try {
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

          const meRes = await fetch('/api/auth/me');
          if (!meRes.ok) return;

          const me = await meRes.json();
          if (!active) return;
          setUser(me);

          const historyRes = await fetch('/api/history');
          if (!historyRes.ok) {
            if (active) setHistoryError('Gagal memuat riwayat dari server.');
            return;
          }

          const data = await historyRes.json();
          if (!active) return;

          setHistoryError('');
          const sessions = Array.isArray(data.sessions) ? data.sessions : [];
          const latest = data.latestSession || sessions[0] || null;
          const normalizedHistory = sessions.map((session) => ({
            id: session.id,
            type: session.type,
            tanggal: session.createdAt,
            min: session.scoreMin,
            max: session.scoreMax,
            jumlahSoal: session.questionCount || 0,
          }));

          setHistory(normalizedHistory);
          setStreak({ streak: data.streak || 0 });
          setServerTopicData(
            (Array.isArray(data.topicSummary) ? data.topicSummary : []).map(
              (topic) => ({
                topic: topic.topic,
                pct: topic.percentage ?? topic.pct ?? 0,
                correct: topic.correct || 0,
                total: topic.total || 0,
              })
            )
          );
          setServerTotal(
            typeof data.totalQuestions === 'number' ? data.totalQuestions : null
          );
          setDailyActivity(
            Array.isArray(data.dailyActivity) ? data.dailyActivity : []
          );

          if (latest) {
            setResult({
              theta: latest.theta,
              scoreRange: { min: latest.scoreMin, max: latest.scoreMax },
              answers: [],
              date: latest.createdAt,
            });
          } else {
            setResult(null);
          }
        } catch (e) {
          if (active) setHistoryError('Gagal memuat riwayat dari server.');
        } finally {
          if (active) setLoading(false);
        }
      }

      load();

      return () => {
        active = false;
      };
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
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 py-10">
          <div className="max-w-md text-center">
            <span className="text-6xl">📊</span>
            {user ? (
              <>
                <h1 className="mt-4 text-2xl font-bold text-slate-800">
                  Belum ada sesi
                </h1>
                <p className="mt-2 text-slate-600">
                  Kerjakan placement test atau latihan harian untuk mulai
                  menyimpan riwayat.
                </p>
                <PlanSummary user={user} />
                <div className="mt-6">
                  <DailyActivityTable rows={dailyActivity} />
                </div>
                <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                  <a
                    href="/placement"
                    className="rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
                  >
                    Mulai Placement Test
                  </a>
                  <a
                    href="/latihan"
                    className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Latihan Harian
                  </a>
                  <a
                    href="/coach"
                    className="rounded-xl border border-indigo-300 bg-indigo-50 px-6 py-3 font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    Coach AI
                  </a>
                </div>
              </>
            ) : (
              <>
                <h1 className="mt-4 text-2xl font-bold text-slate-800">
                  Belum ada hasil tes
                </h1>
                <p className="mt-2 text-slate-600">
                  Kerjakan placement test terlebih dahulu untuk melihat estimasi
                  skor dan peta kelemahan.
                </p>
                <a
                  href="/placement"
                  className="mt-6 inline-block rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
                >
                  Mulai Placement Test
                </a>
                <div className="mt-6 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900">
                  Belum masuk?{' '}
                  <a href="/login" className="font-semibold underline">
                    Masuk
                  </a>{' '}
                  agar progresmu tersimpan.
                </div>
              </>
            )}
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
    const totalSoalDone =
      serverTotal !== null
        ? serverTotal
        : allHistory.reduce((sum, h) => sum + (h.jumlahSoal || 0), 0);

  // Streak
  const streakCount = streak ? streak.streak || 0 : 0;
  const pemula = totalSoalDone >= 18;
  const konsisten = streakCount >= 3;
  // Progress menuju target: batas bawah sesi pertama -> batas bawah sesi terakhir
  const firstSession = allHistory.reduce((earliest, h) => {
    if (!h || !h.tanggal) return earliest;
    if (!earliest) return h;
    const current = new Date(h.tanggal).getTime();
    const previous = new Date(earliest.tanggal).getTime();
    if (!Number.isFinite(previous)) return h;
    if (!Number.isFinite(current)) return earliest;
    return current < previous ? h : earliest;
  }, null);

  const firstMin =
    firstSession && Number.isFinite(Number(firstSession.min))
      ? Number(firstSession.min)
      : null;
  const latestMin =
    scoreRange && Number.isFinite(Number(scoreRange.min))
      ? Number(scoreRange.min)
      : null;

  let progress = 0;
  if (latestMin !== null && firstMin !== null) {
    const denominator = target - firstMin;
    if (denominator > 0) {
      progress = ((latestMin - firstMin) / denominator) * 100;
    } else {
      progress = latestMin >= target ? 100 : 0;
    }
    progress = Math.max(0, Math.min(100, progress));
  }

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
  const topicDataFromAnswers = Array.from(topicMap.entries()).map(
      ([topic, data]) => ({
        topic,
        pct: Math.round((data.correct / data.total) * 100),
      })
    );
    const topicData =
      user && serverTopicData.length > 0
        ? serverTopicData
        : topicDataFromAnswers;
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

        <PlanSummary user={user} />

        {!user && (
                  <div className="mt-4 flex flex-col gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900 sm:flex-row sm:items-center sm:justify-between">
                    <span>Belum masuk? Masuk agar progresmu tersimpan.</span>
                    <a
                      href="/login"
                      className="font-semibold text-indigo-700 underline"
                    >
                      Masuk
                    </a>
                  </div>
                )}
                {user && historyError && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    {historyError}
                  </div>
                )}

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

        {/* Progres menuju target */}
        {scoreRange && (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">
                  Progres menuju target
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Skor estimasi terakhir:{' '}
                  <span className="font-semibold text-slate-900">
                    {scoreRange.min} - {scoreRange.max}
                  </span>
                  <span className="ml-2">
                    Target: <span className="font-semibold text-slate-900">{target}</span>
                  </span>
                </p>
              </div>
              <a
                href="/coach"
                role="button"
                className="self-start rounded-xl bg-indigo-600 px-4 py-2 text-center text-sm font-semibold text-white transition hover:bg-indigo-700 sm:self-auto"
              >
                Tanya Coach AI
              </a>
            </div>
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Progres ke target</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{ width: `${Math.round(progress)}%` }}
                />
              </div>
            </div>
            <p className="mt-2 text-sm text-slate-700">
              {scoreRange.min >= target
                ? 'Kamu sudah melewati targetmu, tetap latihan supaya konsisten'
                : `Kurang ${target - scoreRange.min} poin lagi dari targetmu`}
            </p>
          </div>
        )}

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

        {user && (
          <div className="mt-6">
            <DailyActivityTable rows={dailyActivity} />
          </div>
        )}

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
                    <a
                      href="/coach"
                      className="rounded-xl bg-indigo-600 px-5 py-2 font-semibold text-white hover:bg-indigo-700"
                    >
                      Coach AI
                    </a>
                  </div>
                </div>
              </div>
            );
          }
