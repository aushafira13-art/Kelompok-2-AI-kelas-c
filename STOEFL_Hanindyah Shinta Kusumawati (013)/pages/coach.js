'use client';

import { useEffect, useRef, useState } from 'react';
import { PLANS, getPlanKey } from '../src/lib/plans';
import {
  COACH_UPGRADE_MESSAGE,
  getCoachCount,
  getGuestCoachCount,
  getGuestCoachSummary,
  incrementCoachCount,
  incrementGuestCoachCount,
} from '../src/lib/coachClient';
import { getCurrentUser } from '../src/lib/sessionSync';

const WELCOME =
  'Halo! Saya Coach AI. Tanya saja soal belajar bahasa Inggris atau TOEFL, atau teks salah satu saran di bawah.';

const SUGGESTIONS = [
  'Apa kelemahanku?',
  'Buatkan rencana belajar 3 hari',
  'Jelaskan tenses dengan mudah',
];

export default function CoachPage() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: WELCOME },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasStarted, setHasStarted] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [isGuest, setIsGuest] = useState(true);
  const [planKey, setPlanKey] = useState('free');
  const [usedToday, setUsedToday] = useState(0);
  const bottomRef = useRef(null);

  const limit = PLANS[planKey].coachPerDay;
  const remaining = Math.max(0, limit - usedToday);

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((currentUser) => {
        if (!active) return;
        const key = getPlanKey(currentUser);
        setPlanKey(key);
        setIsGuest(!currentUser);
        setUsedToday(!currentUser ? getGuestCoachCount() : getCoachCount());
      })
      .catch(() => {
        if (active) {
          setIsGuest(true);
          setPlanKey('free');
          setUsedToday(0);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  async function sendMessage(rawText) {
    const text = typeof rawText === 'string' ? rawText.trim() : '';
    if (!text || loading || limitReached) return;
    if (text.length > 500) {
      setError('Pesan maksimal 500 karakter.');
      return;
    }

    if (usedToday >= limit) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: COACH_UPGRADE_MESSAGE },
      ]);
      setLimitReached(true);
      return;
    }

    const userMessage = { role: 'user', content: text };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setHasStarted(true);
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.slice(-6),
          summary: isGuest ? getGuestCoachSummary() : undefined,
        }),
      });
      const data = await response.json().catch(() => null);

      if (response.status === 429) {
        const message =
          (data && data.error) ||
          'Batas harian Coach AI tercapai. Upgrade ke Pro (mode demo) untuk akses lebih banyak.';
        setMessages((prev) => [...prev, { role: 'assistant', content: message }]);
        setLimitReached(true);
        return;
      }

      if (!response.ok) {
        setMessages((prev) => prev.slice(0, -1));
        setInput(text);
        setError(
          (data && data.error) ||
            'Tidak bisa terhubung ke Coach AI. Coba lagi.',
        );
        return;
      }

      const reply =
        (data && (data.reply || data.message)) ||
        'Maaf, saya belum bisa menjawab. Coba pertanyaan lain.';
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);

      if (isGuest) {
        incrementGuestCoachCount();
      } else {
        incrementCoachCount();
      }
      setUsedToday((previous) => previous + 1);
    } catch {
      setMessages((prev) => prev.slice(0, -1));
      setInput(text);
      setError('Tidak bisa terhubung ke Coach AI. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage(input);
  }

  const chipsVisible = !hasStarted && !loading && !limitReached;

  return (
    <div className="min-h-screen bg-slate-50 py-6">
      <div className="mx-auto max-w-3xl px-4">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <header className="border-b border-slate-200 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-lg font-bold text-slate-900">Coach AI</h1>
                <p className="text-sm text-slate-600">
                  Pelatih TOEFL ITP pribadi untuk pelajar Indonesia.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Jawaban AI bisa keliru.
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Sisa pesan Coach AI hari ini: {remaining} dari {limit}
                </p>
              </div>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                TOEFL
              </span>
            </div>
          </header>

          {planKey !== 'sprint' && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 bg-indigo-50 px-4 py-2">
              <p className="text-xs font-medium text-indigo-900">
                Coach AI penuh khusus paket Sprint
              </p>
              <a
                href="/harga"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                Lihat paket
              </a>
            </div>
          )}

          <div className="h-[60vh] space-y-3 overflow-y-auto p-4">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                    message.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  {message.content}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  Coach AI sedang mengetik...
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {chipsVisible && (
            <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-white px-4 py-3">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => sendMessage(suggestion)}
                  className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200 bg-slate-50 p-3"
          >
            {error && (
              <p
                role="alert"
                className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </p>
            )}
            {limitReached && (
              <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                Batas harian Coach AI tercapai. Upgrade ke Pro (mode demo) atau
                coba lagi besok.
              </p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                maxLength={500}
                rows={2}
                disabled={loading || limitReached}
                placeholder="Tanya Coach AI..."
                className="min-h-[3.5rem] flex-1 resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100"
              />
              <button
                type="submit"
                disabled={loading || limitReached || !input.trim()}
                className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 sm:self-end"
              >
                {loading ? 'Mengirim...' : 'Kirim'}
              </button>
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
              <span>Maksimal 500 karakter</span>
              <span>{input.length}/500</span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}