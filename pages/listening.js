'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { listeningSets } from '../src/lib/listening';
import { getCurrentUser } from '../src/lib/sessionSync';
import { PLANS, getPlanKey } from '../src/lib/plans';

const STORAGE_KEY = 'stoefl_listening';
const VOICE_KEY = 'stoefl_voice';
const SPEEDS = [0.8, 1, 1.2];

const FILTERS = [
  { key: 'all', label: 'Semua' },
  { key: 'conversation', label: 'Percakapan' },
  { key: 'lecture', label: 'Kuliah' },
];

function splitSentences(text) {
  const protectedText = text.replace(
    /\b(Dr|Mr|Mrs|Ms|Prof|St|vs|etc)\./gi,
    (match) => match.replace('.', '\u0000')
  );

  return protectedText
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.replace(/\u0000/g, '.').trim())
    .filter(Boolean);
}

function buildSentences(set) {
  const result = [];

  set.lines.forEach((line, lineIndex) => {
    splitSentences(line.text).forEach((text, sentenceIndex) => {
      result.push({
        id: `${set.id}-${lineIndex}-${sentenceIndex}`,
        lineIndex,
        sentenceIndex,
        speaker: line.speaker,
        text,
      });
    });
  });

  return result;
}

function getBestResult(setId, results) {
  const valid = results.filter(
    (item) =>
      item &&
      item.setId === setId &&
      Number.isFinite(item.benar) &&
      Number.isFinite(item.total) &&
      item.total > 0
  );

  if (valid.length === 0) return null;

  return valid.reduce((best, current) => {
    const bestRatio = best.benar / best.total;
    const currentRatio = current.benar / current.total;

    if (currentRatio > bestRatio) return current;
    if (currentRatio === bestRatio && current.benar > best.benar) return current;
    return best;
  });
}

function getTopicStats(set, answers) {
  const totals = new Map();

  set.questions.forEach((question) => {
    const item = totals.get(question.topic) || { total: 0, correct: 0 };
    item.total += 1;
    totals.set(question.topic, item);
  });

  answers.forEach((answer) => {
    const item = totals.get(answer.topic);
    if (item) item.correct += answer.correct ? 1 : 0;
  });

  return [...totals.entries()].map(([topic, stats]) => ({
    topic,
    total: stats.total,
    correct: stats.correct,
    percent: Math.round((stats.correct / stats.total) * 100),
  }));
}

function pickVoice(set, speaker, voices, selectedVoiceURI) {
  if (voices.length === 0) return null;

  const selected = voices.find((voice) => voice.voiceURI === selectedVoiceURI) || voices[0];

  if (set?.kind !== 'conversation') return selected;
  if (voices.length < 2) return selected;

  const speakers = [...new Set(set.lines.map((line) => line.speaker))];
  const index = Math.max(0, speakers.indexOf(speaker));
  const others = voices.filter((voice) => voice.voiceURI !== selected.voiceURI);

  return others[index % others.length] || selected;
}

export default function ListeningPage() {
  const [filter, setFilter] = useState('all');
  const [planKey, setPlanKey] = useState('free');
  const [results, setResults] = useState([]);
  const [selectedSetId, setSelectedSetId] = useState(null);
  const [mode, setMode] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [answers, setAnswers] = useState([]);
  const [score, setScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);
  const [voices, setVoices] = useState([]);
  const [voicesReady, setVoicesReady] = useState(false);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [audioUnavailable, setAudioUnavailable] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [currentSentence, setCurrentSentence] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [playCount, setPlayCount] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [hasFinishedAudio, setHasFinishedAudio] = useState(false);

  const speechToken = useRef(0);
  const hasStartedRef = useRef(false);
  const hasStoppedRef = useRef(false);
  const speakAtIndexRef = useRef(null);

  const filteredSets = useMemo(
    () =>
      filter === 'all'
        ? listeningSets
        : listeningSets.filter((set) => set.kind === filter),
    [filter]
  );

  const selectedSet = useMemo(
    () => listeningSets.find((set) => set.id === selectedSetId) || null,
    [selectedSetId]
  );

  const sentences = useMemo(
    () => (selectedSet ? buildSentences(selectedSet) : []),
    [selectedSet]
  );

  const currentQuestionData = selectedSet
    ? selectedSet.questions[currentQuestion] || null
    : null;

  const topicStats = useMemo(
    () => (selectedSet ? getTopicStats(selectedSet, answers) : []),
    [selectedSet, answers]
  );

  const canUseSpeech = !audioUnavailable && voices.length > 0;
  const isTest = mode === 'test';
  const playLimitReached = isTest && playCount >= 2 && !isPaused;
  const bestForSelected = selectedSet ? getBestResult(selectedSet.id, results) : null;
  const sampleCount = PLANS[planKey].listeningSampleCount;
  const isSetLocked = (set) =>
    planKey !== 'sprint' && listeningSets.indexOf(set) >= sampleCount;

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const unavailable = !window.speechSynthesis || (voicesReady && voices.length === 0);
    setAudioUnavailable(unavailable);
    if (unavailable) setTranscriptOpen(true);
  }, [voices, voicesReady]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    const syncVoices = () => {
      const available = window.speechSynthesis
        .getVoices()
        .filter((voice) => /^en/i.test(voice.lang || ''));

      setVoices(available);
      setVoicesReady(true);

      const saved = window.localStorage.getItem(VOICE_KEY);
      if (saved) {
        const match = available.find((voice) => voice.voiceURI === saved);
        if (match) setSelectedVoiceURI(match.voiceURI);
        else if (available[0]) setSelectedVoiceURI(available[0].voiceURI);
      } else if (available[0]) {
        setSelectedVoiceURI(available[0].voiceURI);
      }
    };

    syncVoices();
    window.speechSynthesis.onvoiceschanged = syncVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) setResults(parsed);
    } catch {
      setResults([]);
    }
  }, []);

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((currentUser) => {
        if (active) setPlanKey(getPlanKey(currentUser));
      })
      .catch(() => {
        if (active) setPlanKey('free');
      });

    return () => {
      active = false;
    };
  }, []);

  const speakAtIndex = (index) => {
    if (typeof window === 'undefined') return;
    if (!window.speechSynthesis) return;
    if (index < 0 || index >= sentences.length) {
      setIsPlaying(false);
      setIsPaused(false);
      return;
    }

    const token = ++speechToken.current;
    const synthesis = window.speechSynthesis;
    synthesis.cancel();

    const sentence = sentences[index];
    if (!sentence) return;

    const utterance = new window.SpeechSynthesisUtterance(sentence.text);
    utterance.lang = 'en-US';
    utterance.rate = speed;

    const voice = pickVoice(selectedSet, sentence.speaker, voices, selectedVoiceURI);
    if (voice) utterance.voice = voice;

    if (selectedSet?.kind === 'conversation') {
      const speakers = [...new Set(selectedSet.lines.map((line) => line.speaker))];
      const speakerIndex = Math.max(0, speakers.indexOf(sentence.speaker));
      utterance.pitch = voices.length > 1 ? 1 : speakerIndex === 0 ? 1 : 0.85;
    }

    utterance.onend = () => {
      if (speechToken.current !== token) return;

      if (index < sentences.length - 1) {
        setCurrentSentence(index + 1);
        speakAtIndexRef.current(index + 1);
      } else {
        setIsPlaying(false);
        setIsPaused(false);
        setHasFinishedAudio(true);
      }
    };

    utterance.onerror = () => {
      if (speechToken.current !== token) return;
      setIsPlaying(false);
      setIsPaused(false);
    };

    speakAtIndexRef.current = speakAtIndex;
    synthesis.speak(utterance);

    hasStartedRef.current = true;
    hasStoppedRef.current = false;
    setHasFinishedAudio(false);
    setIsPlaying(true);
    setIsPaused(false);
  };

  const handlePlay = () => {
    if (audioUnavailable) {
      setTranscriptOpen(true);
      return;
    }
    if (!sentences.length) return;

    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      setIsPlaying(true);
      return;
    }

    if (isTest && playCount >= 2) return;

    setPlayCount((count) => count + 1);

    const startFresh =
      !hasStartedRef.current || hasStoppedRef.current || hasFinishedAudio;

    if (startFresh) {
      setCurrentSentence(0);
      speakAtIndex(0);
      return;
    }

    speakAtIndex(currentSentence);
  };

  const handlePause = () => {
    if (!isPlaying || isPaused) return;
    window.speechSynthesis.pause();
    setIsPaused(true);
    setIsPlaying(false);
  };

  const handleNext = () => {
    if (!sentences.length) return;
    if (currentSentence >= sentences.length - 1) return;

    if (audioUnavailable) {
      setCurrentSentence(currentSentence + 1);
      return;
    }

    window.speechSynthesis.cancel();
    speakAtIndex(currentSentence + 1);
  };

  const handleStop = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    speechToken.current += 1;
    hasStartedRef.current = false;
    hasStoppedRef.current = true;
    setHasFinishedAudio(false);
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentSentence(0);
  };

  const handleReplayCurrent = () => {
    if (audioUnavailable || !sentences.length) return;
    speakAtIndex(currentSentence);
  };

  const handleSentenceClick = (index) => {
    if (mode !== 'practice') return;
    setCurrentSentence(index);
    if (!audioUnavailable) speakAtIndex(index);
  };

  const saveResult = (result) => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const next = Array.isArray(parsed) ? [...parsed, result] : [result];
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setResults(next);
    } catch {
      setResults((previous) => [...previous, result]);
    }
  };

  const startPractice = (nextMode) => {
    if (!selectedSet) return;
    if (isSetLocked(selectedSet)) return;

    setMode(nextMode);
    setCurrentQuestion(0);
    setSelectedOption(null);
    setAnswered(false);
    setAnswers([]);
    setScore(0);
    setQuizFinished(false);
    setCurrentSentence(0);
    setPlayCount(0);
    setIsPlaying(false);
    setIsPaused(false);
    setHasFinishedAudio(false);
    setTranscriptOpen(nextMode === 'practice');
    hasStartedRef.current = false;
    hasStoppedRef.current = false;
    speechToken.current += 1;

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  const closeStart = () => {
    setSelectedSetId(null);
    setMode(null);
  };

  const handleBack = () => {
    setMode(null);
    setSelectedSetId(null);
    setQuizFinished(false);
    setCurrentQuestion(0);
    setSelectedOption(null);
    setAnswered(false);
    setAnswers([]);
    setScore(0);
    setCurrentSentence(0);
    setPlayCount(0);
    setIsPlaying(false);
    setIsPaused(false);
    setHasFinishedAudio(false);
    hasStartedRef.current = false;
    hasStoppedRef.current = false;
    speechToken.current += 1;

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  const handleCheck = () => {
    if (!currentQuestionData || selectedOption === null || answered) return;

    const correct = selectedOption === currentQuestionData.answerIndex;
    const nextAnswers = [
      ...answers,
      {
        questionId: currentQuestionData.id,
        correct,
        topic: currentQuestionData.topic,
      },
    ];

    setAnswers(nextAnswers);
    setScore((previous) => previous + (correct ? 1 : 0));
    setAnswered(true);
  };

  const handleNextQuestion = () => {
    if (!selectedSet || !currentQuestionData || !answered) return;

    if (currentQuestion >= selectedSet.questions.length - 1) {
      const finalScore = answers.filter((item) => item.correct).length;

      saveResult({
        tanggal: new Date().toISOString(),
        setId: selectedSet.id,
        mode: mode === 'practice' ? 'latihan' : 'tes',
        benar: finalScore,
        total: selectedSet.questions.length,
      });
      setQuizFinished(true);
      return;
    }

    setCurrentQuestion((index) => index + 1);
    setSelectedOption(null);
    setAnswered(false);
  };

  const handleListenAgain = () => {
    if (!selectedSet || !mode) return;

    setCurrentSentence(0);
    setIsPlaying(false);
    setIsPaused(false);
    setHasFinishedAudio(false);
    speechToken.current += 1;

    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    window.setTimeout(() => {
      speakAtIndex(0);
    }, 0);
  };

  const typeLabel = (set) => (set.kind === 'conversation' ? 'Percakapan' : 'Kuliah');

  const showStartModal = Boolean(selectedSet && !mode);
  const practiceView = Boolean(selectedSet && mode);
  const summaryView = practiceView && quizFinished;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-6">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Latihan Listening
          </h1>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Pilih set, putar audio, dan jawab pertanyaan.
          </p>
        </header>

        {!practiceView && (
          <>
            <div className="flex flex-wrap gap-2">
              {FILTERS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setFilter(item.key)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    filter === item.key
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredSets.map((set) => {
                const best = getBestResult(set.id, results);
                const done = Boolean(best);
                const locked = isSetLocked(set);

                return (
                  <div
                    key={set.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-lg font-semibold text-slate-900">
                        {set.title}
                      </h2>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                        {typeLabel(set)}
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-slate-600">
                      {set.questions.length} soal
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`text-xs font-medium ${
                          done ? 'text-indigo-700' : 'text-slate-500'
                        }`}
                      >
                        {done ? 'Selesai' : 'Belum dikerjakan'}
                      </span>
                      {done && (
                        <span className="text-xs text-slate-600">
                          Skor terbaik: {best.benar}/{best.total} ({Math.round(
                            (best.benar / best.total) * 100
                          )}
                          %)
                        </span>
                      )}
                    </div>

                    {locked ? (
                      <a
                        href="/harga"
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          className="h-4 w-4"
                          aria-hidden="true"
                        >
                          <rect
                            x="4"
                            y="10"
                            width="16"
                            height="11"
                            rx="2"
                          />
                          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                        </svg>
                        Khusus Sprint
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedSetId(set.id)}
                        className="mt-4 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                      >
                        Mulai
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {showStartModal && selectedSet && (
              <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/40 p-4">
                <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
                  <h2 className="text-xl font-bold text-slate-900">
                    {selectedSet.title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {typeLabel(selectedSet)} · {selectedSet.questions.length} soal
                    {bestForSelected
                      ? ` · Skor terbaik ${bestForSelected.benar}/${bestForSelected.total}`
                      : ''}
                  </p>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => startPractice('practice')}
                      className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-left transition hover:bg-indigo-100"
                    >
                      <span className="font-semibold text-indigo-900">Mode Latihan</span>
                      <span className="mt-1 block text-xs text-slate-700">
                        Putar tanpa batas, transkrip boleh dibuka kapan saja, boleh
                        ulang per kalimat.
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startPractice('test')}
                      className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-300"
                    >
                      <span className="font-semibold text-slate-900">Mode Tes</span>
                      <span className="mt-1 block text-xs text-slate-600">
                        Maksimal 2 putar, transkrip tersembunyi sampai selesai, tanpa
                        ulang per kalimat.
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={closeStart}
                    className="mt-4 w-full rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {practiceView && !quizFinished && selectedSet && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="space-y-4">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      {selectedSet.title}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      {typeLabel(selectedSet)} ·{' '}
                      {mode === 'practice' ? 'Mode Latihan' : 'Mode Tes'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleBack}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Kembali
                  </button>
                </div>

                {audioUnavailable && (
                  <p className="mt-4 rounded-lg bg-slate-100 p-3 text-sm text-slate-800">
                    Audio tidak tersedia di perangkat ini. Transkrip dibuka sebagai
                    cadangan.
                  </p>
                )}

                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handlePlay}
                      disabled={!canUseSpeech || playLimitReached}
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                    >
                      Putar
                    </button>
                    <button
                      type="button"
                      onClick={handlePause}
                      disabled={!isPlaying}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Jeda
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      disabled={
                        !sentences.length || currentSentence >= sentences.length - 1
                      }
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Lanjut
                    </button>
                    <button
                      type="button"
                      onClick={handleStop}
                      disabled={!sentences.length}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Hentikan
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-slate-600">Kecepatan:</span>
                    {SPEEDS.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setSpeed(option)}
                        aria-pressed={speed === option}
                        className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                          speed === option
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {option}x
                      </button>
                    ))}

                    <label className="text-sm text-slate-600">
                      Suara:{' '}
                      <select
                        value={selectedVoiceURI}
                        onChange={(event) => {
                          setSelectedVoiceURI(event.target.value);
                          try {
                            window.localStorage.setItem(VOICE_KEY, event.target.value);
                          } catch {
                            // penyimpanan suara gagal, abaikan
                          }
                        }}
                        className="ml-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700"
                      >
                        <option value="">Suara default</option>
                        {voices.map((voice) => (
                          <option key={voice.voiceURI} value={voice.voiceURI}>
                            {voice.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                    <span>
                      Kalimat {Math.min(currentSentence + 1, sentences.length)} dari{' '}
                      {sentences.length}
                    </span>
                    <span>
                      {isTest
                        ? `Putar ${Math.min(playCount, 2)} dari 2`
                        : 'Putar tanpa batas'}
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-indigo-500"
                      style={{
                        width: `${
                          sentences.length
                            ? (Math.min(currentSentence + 1, sentences.length) /
                                sentences.length) *
                              100
                            : 0
                        }%`,
                      }}
                    />
                  </div>

                  {playLimitReached && isTest && (
                    <p className="text-sm text-slate-600">
                      Batas 2 putar dalam Mode Tes tercapai.
                    </p>
                  )}
                </div>
              </section>

              {(mode === 'practice' || audioUnavailable) && transcriptOpen && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold text-slate-900">Transkrip</h3>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setTranscriptOpen((value) => !value)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                      >
                        {transcriptOpen ? 'Sembunyikan transkrip' : 'Lihat transkrip'}
                      </button>
                      {mode === 'practice' && (
                        <button
                          type="button"
                          onClick={handleReplayCurrent}
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                        >
                          Ulang kalimat ini
                        </button>
                      )}
                    </div>
                  </div>

                  {transcriptOpen && (
                    <ol className="mt-3 space-y-2">
                      {sentences.map((sentence, index) => (
                        <li
                          key={sentence.id}
                          className={`rounded-lg p-3 text-sm ${
                            index === currentSentence
                              ? 'bg-indigo-50 text-indigo-900'
                              : 'text-slate-700'
                          } ${mode === 'practice' ? 'cursor-pointer hover:bg-slate-50' : ''}`}
                          onClick={
                            mode === 'practice' ? () => handleSentenceClick(index) : undefined
                          }
                        >
                          <span className="mr-2 text-xs font-semibold text-slate-500">
                            {sentence.speaker}
                          </span>
                          <span>{sentence.text}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              )}
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-slate-900">
                  Soal {currentQuestion + 1} dari {selectedSet.questions.length}
                </h2>
                <span className="text-sm text-slate-600">Skor: {score}</span>
              </div>

              {currentQuestionData && (
                <>
                  <h3 className="mt-4 text-lg font-semibold text-slate-900">
                    {currentQuestionData.text}
                  </h3>

                  <div className="mt-3 space-y-2">
                    {currentQuestionData.options.map((option, index) => {
                      const isSelected = selectedOption === index;
                      const isCorrectOption = index === currentQuestionData.answerIndex;
                      const showResult = answered;

                      const optionClass = showResult
                        ? isCorrectOption
                          ? 'border-indigo-500 bg-indigo-50'
                          : isSelected
                            ? 'border-slate-400 bg-slate-100'
                            : 'border-slate-200 bg-white'
                        : isSelected
                          ? 'border-indigo-500 bg-indigo-50'
                          : 'border-slate-200 bg-white hover:border-indigo-300';

                      return (
                        <button
                          key={index}
                          type="button"
                          onClick={() => setSelectedOption(index)}
                          disabled={answered}
                          className={`w-full rounded-xl border p-3 text-left text-sm transition ${optionClass}`}
                        >
                          <span className="font-medium">
                            {String.fromCharCode(65 + index)}.
                          </span>{' '}
                          {option}
                          {showResult && isCorrectOption && (
                            <span className="ml-2 text-xs font-semibold text-indigo-700">
                              Benar
                            </span>
                          )}
                          {showResult && isSelected && !isCorrectOption && (
                            <span className="ml-2 text-xs font-semibold text-slate-600">
                              Salah
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4">
                    {!answered ? (
                      <button
                        type="button"
                        onClick={handleCheck}
                        disabled={selectedOption === null}
                        className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 sm:w-auto"
                      >
                        Periksa Jawaban
                      </button>
                    ) : (
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-sm font-semibold text-slate-900">
                          {answers[answers.length - 1]?.correct ? 'Benar' : 'Salah'}
                        </p>
                        <p className="mt-1 text-sm text-slate-600">
                          {currentQuestionData.explanation}
                        </p>
                        <button
                          type="button"
                          onClick={handleNextQuestion}
                          className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                        >
                          {currentQuestion === selectedSet.questions.length - 1
                            ? 'Lihat Ringkasan'
                            : 'Lanjut'}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
        )}

        {summaryView && selectedSet && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-2xl font-bold text-slate-900">Ringkasan</h2>
            <p className="mt-2 text-sm text-slate-600">
              Skor: {answers.filter((item) => item.correct).length}/
              {selectedSet.questions.length} ({Math.round(
                (answers.filter((item) => item.correct).length /
                  selectedSet.questions.length) *
                100
              )}
              %)
            </p>

            <div className="mt-4">
              <h3 className="font-semibold text-slate-900">Per topik</h3>
              <ul className="mt-2 space-y-1 text-sm text-slate-600">
                {topicStats.map((item) => (
                  <li
                    key={item.topic}
                    className="flex items-center justify-between gap-3"
                  >
                    <span>{item.topic}</span>
                    <span>
                      {item.correct}/{item.total} ({item.percent}%)
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5">
              <h3 className="font-semibold text-slate-900">Transkrip</h3>
              <ol className="mt-2 space-y-2">
                {sentences.map((sentence) => (
                  <li
                    key={sentence.id}
                    className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700"
                  >
                    <span className="mr-2 text-xs font-semibold text-slate-500">
                      {sentence.speaker}
                    </span>
                    <span>{sentence.text}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={handleListenAgain}
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Dengarkan lagi
              </button>
              <button
                type="button"
                onClick={handleBack}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Set lain
              </button>
              <a
                href="/dashboard"
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Ke Dashboard
              </a>
            </div>
          </section>
        )}

        <p className="mt-8 text-xs text-slate-500">
          Audio dibacakan oleh suara browser, kualitas bergantung perangkat. Latihan
          ini belum masuk estimasi skor.
        </p>
      </main>
    </div>
  );
}