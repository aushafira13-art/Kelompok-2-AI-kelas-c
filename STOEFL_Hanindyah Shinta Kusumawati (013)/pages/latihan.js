import Head from 'next/head';
import { useEffect, useState } from 'react';
import { questions } from '../src/lib/questions';
import { updateTheta, thetaToToeflScore } from '../src/lib/adaptive';
import { getCurrentUser, saveSession } from '../src/lib/sessionSync';
import { PLANS, getPlanKey } from '../src/lib/plans';
import AiExplanation from '../src/components/AiExplanation';

const SESSION_SIZE = 10;
const POOL = questions.filter((q) => q.section === 'structure' || q.section === 'reading');

function ymd(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    /* abaikan */
  }
}

function pickNext(theta, answeredIds, review, today) {
  // 1. Prioritaskan soal review yang sudah jatuh tempo
  for (const r of review) {
    if (r.due <= today && !answeredIds.includes(r.id)) {
      const q = POOL.find((x) => x.id === r.id);
      if (q) return q;
    }
  }
  // 2. Selain itu, pilih soal dengan b paling dekat theta
  let best = null;
  let bestDist = Infinity;
  for (const q of POOL) {
    if (answeredIds.includes(q.id)) continue;
    const dist = Math.abs(q.b - theta);
    if (dist < bestDist) {
      best = q;
      bestDist = dist;
    }
  }
  return best;
}

export default function Latihan() {
  const [ready, setReady] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [total, setTotal] = useState(SESSION_SIZE);
  const [theta, setTheta] = useState(0);
  const [current, setCurrent] = useState(null);
  const [answeredIds, setAnsweredIds] = useState([]);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [sessionAnswers, setSessionAnswers] = useState([]);
  const [finished, setFinished] = useState(false);
  const [premium, setPremium] = useState(false);

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((currentUser) => {
        if (!active) return;

        const planKey = getPlanKey(currentUser);
                const plan = PLANS[planKey];
                const isFree = planKey === 'free';
                setPremium(!isFree);

                const today = ymd(new Date());
                const result = readJSON('stoefl_result', null);
                const startTheta =
                  result && typeof result.theta === 'number' ? result.theta : 0;
                const daily = readJSON('stoefl_daily', { tanggal: today, jumlah: 0 });
                const used =
                  !isFree &&
                  daily &&
                  daily.tanggal === today &&
                  Number.isFinite(daily.jumlah)
                    ? daily.jumlah
                    : 0;
                const limit =
                  plan.practicePerDay === null
                    ? Number.MAX_SAFE_INTEGER
                    : plan.practicePerDay;
                const remaining = limit - used;

        setTheta(startTheta);

        if (remaining <= 0) {
          setLimitReached(true);
          setReady(true);
          return;
        }

        const size = Math.min(SESSION_SIZE, remaining);
        setTotal(size);
        const review = readJSON('stoefl_review', []);
        setCurrent(pickNext(startTheta, [], review, today));
        setReady(true);
      })
      .catch(() => {
        if (active) {
          setPremium(false);
          setReady(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  function handleAnswer(index) {
    if (selected !== null || !current) return;
    const today = ymd(new Date());
    const correct = index === current.answerIndex;
    setSelected(index);
    setSessionAnswers((prev) => [
      ...prev,
      {
        questionId: current.id,
        topic: current.topic,
        section: current.section,
        correct,
      },
    ]);
    if (correct) setScore((s) => s + 1);

    setTheta((t) => updateTheta(t, current.b, correct ? 1 : 0, answeredIds.length));

    // Update daftar review
    let review = readJSON('stoefl_review', []);
    review = review.filter((r) => r.id !== current.id);
    if (!correct) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      review.push({ id: current.id, due: ymd(tomorrow) });
    }
    writeJSON('stoefl_review', review);

    // Update batas harian (hanya untuk non-premium)
    if (!premium) {
      const daily = readJSON('stoefl_daily', { tanggal: today, jumlah: 0 });
      const used =
        daily && daily.tanggal === today && Number.isFinite(daily.jumlah)
          ? daily.jumlah
          : 0;
      writeJSON('stoefl_daily', { tanggal: today, jumlah: used + 1 });
    }
  }

  async function handleNext() {
    const ids = [...answeredIds, current.id];
    setAnsweredIds(ids);
    setSelected(null);
    if (ids.length >= total) {
      const scoreRange = thetaToToeflScore(theta, total);
      const user = await getCurrentUser();
      if (user) {
        await saveSession({
          type: 'latihan',
          theta,
          scoreMin: scoreRange.min,
          scoreMax: scoreRange.max,
          answers: sessionAnswers.map((answer) => ({
            questionId: answer.questionId,
            topic: answer.topic,
            section: answer.section,
            correct: answer.correct,
          })),
        });
      }
      setFinished(true);
      return;
    }
    const today = ymd(new Date());
    const review = readJSON('stoefl_review', []);
    const next = pickNext(theta, ids, review, today);
    if (!next) {
      setFinished(true);
      return;
    }
    setCurrent(next);
  }

  function letter(i) {
    return String.fromCharCode(65 + i);
  }

  const shell = 'min-h-screen bg-slate-50 px-4 py-8';
  const card = 'mx-auto max-w-2xl rounded-2xl bg-white p-5 shadow-sm border border-slate-200';

  if (!ready) {
    return (
      <div className={shell}>
        <div className={card}>Memuat...</div>
      </div>
    );
  }

  if (limitReached) {
    return (
      <div className={shell}>
        <Head><title>Latihan Harian | STOEFL</title></Head>
        <div className={card}>
          <h1 className="text-xl font-bold text-slate-900">Batas harian tercapai</h1>
          <p className="mt-2 text-slate-600">
            Paket Gratis dibatasi 10 soal per hari. Kembali lagi besok, atau upgrade ke Pro untuk latihan tanpa batas
            (mode demo, belum ada pembayaran).
          </p>
          <div className="mt-4 flex gap-3">
            <a href="/dashboard" className="rounded-lg bg-indigo-600 px-4 py-2 text-white font-medium">Ke Dashboard</a>
            <a href="/" className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700">Beranda</a>
          </div>
        </div>
      </div>
    );
  }

  if (finished) {
    const pct = total > 0 ? Math.round((score / total) * 100) : 0;
    return (
      <div className={shell}>
        <Head><title>Ringkasan Latihan | STOEFL</title></Head>
        <div className={card}>
          <h1 className="text-xl font-bold text-slate-900">Sesi selesai</h1>
          <p className="mt-2 text-3xl font-bold text-indigo-600">{score} / {total}</p>
          <p className="text-slate-600">Akurasi sesi ini: {pct}%</p>
          <p className="mt-3 text-sm text-slate-500">
            Soal yang salah akan muncul lagi besok sebagai bahan ulangan.
          </p>
          <div className="mt-4 flex gap-3">
            <a href="/dashboard" className="rounded-lg bg-indigo-600 px-4 py-2 text-white font-medium">Ke Dashboard</a>
            <a href="/latihan" className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700">
              {premium ? 'Mulai sesi baru' : 'Latihan lagi'}
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!current) {
    return (
      <div className={shell}>
        <div className={card}>Soal tidak tersedia.</div>
      </div>
    );
  }

  const answered = selected !== null;
  const progress = Math.round((answeredIds.length / total) * 100);

  return (
    <div className={shell}>
      <Head><title>Latihan Harian | STOEFL</title></Head>
      <div className="mx-auto max-w-2xl">
        <div className="mb-3 flex items-center justify-between text-sm text-slate-600">
          <span>Soal {answeredIds.length + 1} dari {total}</span>
          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs">{current.topic}</span>
        </div>
        <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div className="h-full bg-indigo-600" style={{ width: `${progress}%` }} />
        </div>

        <div className={card}>
          {current.passage && (
            <div className="mb-4 rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-700 border border-slate-200">
              {current.passage}
            </div>
          )}
          <p className="font-medium text-slate-900">{current.text}</p>

          <div className="mt-4 space-y-2">
            {current.options.map((opt, i) => {
              let style = 'border-slate-300 hover:bg-slate-50';
              if (answered) {
                if (i === current.answerIndex) style = 'border-green-500 bg-green-50';
                else if (i === selected) style = 'border-red-500 bg-red-50';
                else style = 'border-slate-200 opacity-70';
              }
              return (
                <button
                  key={i}
                  onClick={() => handleAnswer(i)}
                  disabled={answered}
                  className={`w-full rounded-lg border px-3 py-2 text-left text-slate-800 ${style}`}
                >
                  <span className="mr-2 font-semibold">{letter(i)}.</span>
                  {opt}
                </button>
              );
            })}
          </div>

          {answered && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className={`font-semibold ${selected === current.answerIndex ? 'text-green-700' : 'text-red-700'}`}>
                {selected === current.answerIndex ? 'Benar!' : `Kurang tepat. Jawaban benar: ${letter(current.answerIndex)}.`}
              </p>
              <p className="mt-1 text-sm text-slate-700">{current.explanation}</p>
              {selected !== current.answerIndex && (
                <AiExplanation
                  question={current}
                  chosenIndex={selected}
                />
              )}
              <button
                onClick={handleNext}
                className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white"
              >
                {answeredIds.length + 1 >= total ? 'Lihat ringkasan' : 'Lanjut'}
              </button>
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-slate-500">
          Ini estimasi dan latihan, bukan jaminan hasil tes resmi.
        </p>
      </div>
    </div>
  );
}