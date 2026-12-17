import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  probCorrect,
  updateTheta,
  pickNextQuestion,
  thetaToToeflScore,
} from '../src/lib/adaptive';
import { questions } from '../src/lib/questions';
import { getCurrentUser, saveSession } from '../src/lib/sessionSync';

const TOTAL = 18;
const ALLOWED = ['structure', 'reading'];

export default function Placement() {
  const [theta, setTheta] = useState(0);
  const [answeredIds, setAnsweredIds] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [currentStep, setCurrentStep] = useState(0);

  const pool = questions.filter((q) => ALLOWED.includes(q.section));
  const poolMap = pool.map((q) => ({ id: q.id, b: q.b }));
  const filteredIds = pool.map((q) => q.id);

  useEffect(() => {
    const next = pickNextQuestion(theta, poolMap, answeredIds);
    if (next) {
      const q = pool.find((el) => el.id === next.id);
      setCurrentQuestion(q);
    } else {
      // should not happen, but handle gracefully
      const score = thetaToToeflScore(theta, 0);
      const result = {
        theta,
        scoreRange: { min: score.min, max: score.max },
        answers,
        date: new Date().toISOString(),
      };
      localStorage.setItem('stoefl_result', JSON.stringify(result));
      window.location.href = '/hasil';
    }
  }, []);

  const handleOption = (idx) => {
    setSelectedIndex(idx);
  };

  const handleLanjut = async () => {
    if (selectedIndex === null) return;
    const q = currentQuestion;
    const isCorrect = selectedIndex === q.answerIndex;
    const newTheta = updateTheta(theta, q.b, isCorrect ? 1 : 0, answeredIds.length);
    const newThetaState = newTheta;

    const newAnswers = [
      ...answers,
      {
        id: q.id,
        topic: q.topic,
        section: q.section,
        correct: isCorrect,
        selectedIndex,
      },
    ];
    const newAnsweredIds = [...answeredIds, q.id];

    setTheta(newThetaState);
    setAnswers(newAnswers);
    setAnsweredIds(newAnsweredIds);
    setSelectedIndex(null);

    if (newAnsweredIds.length >= TOTAL) {
      const score = thetaToToeflScore(newThetaState, TOTAL);
      const result = {
        theta: newThetaState,
        scoreRange: { min: score.min, max: score.max },
        answers: newAnswers,
        date: new Date().toISOString(),
      };
      localStorage.setItem('stoefl_result', JSON.stringify(result));

      // --- simpan riwayat ---
      const tarih = new Date().toISOString();
      const historyEntry = {
        tanggal: tarih,
        min: score.min,
        max: score.max,
        jumlahSoal: TOTAL,
      };
      try {
        const history = JSON.parse(localStorage.getItem('stoefl_history') || '[]');
        history.push(historyEntry);
        localStorage.setItem('stoefl_history', JSON.stringify(history));
      } catch (e) {
        // simpan riwayat gagal, abaikan
      }

      // --- simpan streak ---
      try {
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        const formatDate = (d) => {
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        };

        const todayStr = formatDate(today);
        const yesterdayStr = formatDate(yesterday);

        let streakData = { terakhir: todayStr, streak: 1 };
        try {
          const raw = localStorage.getItem('stoefl_streak');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.terakhir) {
              const prevStreak = parsed.streak || 0;
              if (parsed.terakhir === yesterdayStr) {
                streakData.streak = prevStreak + 1;
              } else if (parsed.terakhir === todayStr) {
                streakData.streak = prevStreak;
              } else {
                streakData.streak = 1;
              }
              streakData.terakhir = todayStr;
            }
          }
        } catch (e) {
          // ignore
        }
        localStorage.setItem('stoefl_streak', JSON.stringify(streakData));
      } catch (e) {
        // simpan streak gagal, abaikan
      }

      const user = await getCurrentUser();
      if (user) {
        await saveSession({
          type: 'placement',
          theta: newThetaState,
          scoreMin: score.min,
          scoreMax: score.max,
          answers: newAnswers.map((answer) => ({
            questionId: answer.id,
            topic: answer.topic,
            section: answer.section,
            correct: answer.correct,
          })),
        });
      }

      window.location.href = '/hasil';
      return;
    }

    const next = pickNextQuestion(newThetaState, poolMap, newAnsweredIds);
    if (next) {
      const q2 = pool.find((el) => el.id === next.id);
      setCurrentQuestion(q2);
      setCurrentStep((prev) => prev + 1);
    } else {
      const score = thetaToToeflScore(newThetaState, TOTAL);
      const result = {
        theta: newThetaState,
        scoreRange: { min: score.min, max: score.max },
        answers: newAnswers,
        date: new Date().toISOString(),
      };
      localStorage.setItem('stoefl_result', JSON.stringify(result));
      window.location.href = '/hasil';
    }
  };

  const progress = (answeredIds.length / TOTAL) * 100;

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="mx-auto max-w-2xl px-4">
        <h1 className="text-2xl font-bold text-slate-800 mb-2">Placement Test</h1>
        <p className="text-slate-600 mb-6">
          Pilih jawaban, lalu klik <span className="font-semibold">Lanjut</span>.
          Hasil akan langsung ditampilkan di layar berikutnya.
        </p>

        {/* Progress */}
        <div className="mb-6">
          <div className="flex justify-between text-sm text-slate-600 mb-2">
            <span>Soal {currentStep + 1} dari {TOTAL}</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="h-2 bg-slate-200 rounded-full">
            <div
              className="h-2 bg-indigo-600 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>

        {currentQuestion ? (
          <div>
            {currentQuestion.passage && (
              <div className="mb-4 p-4 bg-white border border-slate-200 rounded-xl">
                <p className="text-sm text-slate-700">{currentQuestion.passage}</p>
              </div>
            )}
            <h2 className="text-xl font-semibold text-slate-800 mb-4">
              {currentQuestion.text}
            </h2>
            <div className="grid gap-3">
              {currentQuestion.options.map((opt, idx) => (
                <button
                  key={idx}
                  onClick={() => handleOption(idx)}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition ${
                    selectedIndex === idx
                      ? 'border-indigo-500 bg-indigo-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="font-medium text-indigo-600">
                    {String.fromCharCode(65 + idx)}.
                  </span>{' '}
                  {opt}
                </button>
              ))}
            </div>

            {selectedIndex !== null && (
              <div className="mt-6">
                <button
                  onClick={handleLanjut}
                  className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700"
                >
                  Lanjut
                </button>
              </div>
            )}
          </div>
        ) : (
          <p>Memuat soal...</p>
        )}

        <div className="mt-6 text-center text-sm text-slate-500">
          <Link href="/">Ke Beranda</Link>
        </div>
      </div>
    </div>
  );
}
