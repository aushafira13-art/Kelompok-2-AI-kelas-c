import { questions } from '../src/lib/questions';
import Head from 'next/head';
import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import AiExplanation from '../src/components/AiExplanation';

export default function Hasil() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const raw = localStorage.getItem('stoefl_result');
    if (!raw) {
      setLoading(false);
      return;
    }
    try {
      setResult(JSON.parse(raw));
    } catch (e) {
      setResult(null);
    }
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <p className="text-slate-600">Memuat hasil...</p>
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

  const { theta, scoreRange, answers, date } = result;

  // ---- per section ----
  const sections = ['structure', 'reading'];
  const sectionData = sections.map((sec) => {
    const total = answers.filter((a) => a.section === sec).length;
    const correct = answers.filter((a) => a.section === sec && a.correct).length;
    const pct = total > 0 ? (correct / total) * 100 : 0;
    return { name: sec, total, correct, pct: Math.round(pct) };
  });

  // ---- per topic ----
  const topicMap = new Map();
  answers.forEach((a) => {
    if (!topicMap.has(a.topic)) topicMap.set(a.topic, { correct: 0, total: 0 });
    topicMap.get(a.topic).total += 1;
    if (a.correct) topicMap.get(a.topic).correct += 1;
  });
  const topicList = Array.from(topicMap.entries()).map(([name, data]) => ({
    name,
    pct: Math.round((data.correct / data.total) * 100),
  }));
  const lowestTopic = topicList.reduce((a, b) => (a.pct < b.pct ? a : b), topicList[0]);

  // ---- wrong answers ----
  const wrongAnswers = answers
    .filter((a) => !a.correct)
    .map((a) => {
      const q = questions.find((el) => el.id === a.id);
      const chosenIndex =
        a.selectedIndex !== undefined ? a.selectedIndex : a.answerIndex;

      return {
        ...a,
        question: q || null,
        chosenIndex,
        text: q ? q.text : '',
        explanation: q ? q.explanation : '',
      };
    });

  const tanggal = new Date(date).toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="mx-auto max-w-4xl px-4">
        <Head>
          <title>Hasil Placement Test - STOEFL</title>
        </Head>

        <h1 className="text-2xl font-bold text-slate-800 mb-1">
          Hasil Placement Test
        </h1>
        <p className="text-sm text-slate-500 mb-6">
          Dilakukan tanggal {tanggal}
        </p>

        {/* Estimated score */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-slate-500">Estimasi skor</p>
          <p className="text-4xl font-extrabold text-slate-800">
            perkiraan {scoreRange.min} - {scoreRange.max}
          </p>
          <p className="text-sm text-slate-500 mt-1">
            Berdasarkan theta = {theta.toFixed(2)} (18 soal)
          </p>
        </div>

        {/* Weakness map */}
        <div className="mt-8">
          <h2 className="text-lg font-semibold text-slate-800 mb-3">
            Peta kelemahan
          </h2>

          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-slate-600 mb-2">
                Persentase per section
              </p>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={sectionData}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12 }}
                    interval={0}
                  />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => `${value}%`}
                    cursor={{
                      fill: 'rgba(99,102,241,0.08)',
                    }}
                  />
                  <Bar dataKey="pct" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div>
              <p className="text-sm font-medium text-slate-600 mb-2">
                Persentase per topik
                <span className="ml-2 text-xs font-normal text-slate-400">
                  {' '}
                  ({lowestTopic.pct}% - terendah)
                </span>
              </p>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={topicList}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11 }}
                    interval={0}
                  />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value) => `${value}%`} />
                  <Bar
                    dataKey="pct"
                    fill="#6366f1"
                    radius={[4, 4, 0, 0]}
                  />
                  {/* Highlight lowest */}
                  {topicList.map((t) => (
                    <Bar
                      key={t.name}
                      dataKey="pct"
                      fill={
                        t.name === lowestTopic.name ? '#ef4444' : '#6366f1'
                      }
                      radius={[4, 4, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          ⚠️ {'\u200B'}
          Ini estimasi, bukan jaminan hasil tes resmi.
        </div>

        {/* Wrong answers */}
        <div className="mt-8">
          <h2 className="text-lg font-semibold text-slate-800 mb-3">
            Soal yang salah
          </h2>
          {wrongAnswers.length === 0 ? (
            <p className="text-slate-500">Belum ada jawaban yang salah.</p>
          ) : (
            <div className="space-y-4">
              {wrongAnswers.map((a) => (
                <div
                  key={a.id}
                  className="border border-red-200 rounded-xl p-4 bg-red-50"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <p className="font-medium text-slate-800">{a.text}</p>
                      <p className="text-sm text-slate-500 mt-1">
                        Pilihan benar:{' '}
                        <span className="font-medium">
                          {a.selectedIndex !== undefined
                            ? a.selectedIndex
                            : a.answerIndex}
                        </span>{' '}
                        - penjelasan: {a.explanation}
                      </p>
                      {a.question &&
                        a.chosenIndex !== undefined &&
                        a.chosenIndex !== null &&
                        Number.isInteger(Number(a.chosenIndex)) && (
                          <AiExplanation
                            question={a.question}
                            chosenIndex={Number(a.chosenIndex)}
                          />
                        )}
                    </div>
                    <span className="mt-1 text-sm font-semibold text-red-600">
                      Salah
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button
            onClick={() => {
              localStorage.removeItem('stoefl_result');
              window.location.href = '/placement';
            }}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50"
          >
            Ulangi tes
          </button>
          <a
            href="/"
            className="flex-1 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-700"
          >
            Ke Dashboard
          </a>
        </div>
      </div>
    </div>
  );
}
