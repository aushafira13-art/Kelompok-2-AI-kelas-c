import { useState } from 'react';
import { explainQuestion } from '../lib/explainClient';

export default function AiExplanation({ question, chosenIndex }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function ask(level) {
    if (loading) return;

    setLoading(true);
    setError('');
    setResult(null);

    const response = await explainQuestion({ question, chosenIndex, level });
    setLoading(false);

    if (!response.ok) {
      setError(response.message || 'Gagal memuat penjelasan. Coba lagi.');
      return;
    }

    setResult({
      explanation: response.explanation,
      fallback: response.fallback,
    });
  }

  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => ask('normal')}
          disabled={loading}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          Jelaskan dengan AI
        </button>
        <button
          type="button"
          onClick={() => ask('sederhana')}
          disabled={loading}
          className="rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-sm font-medium text-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          Jelaskan lebih sederhana
        </button>
      </div>

      {loading && (
        <p className="mt-2 text-sm text-slate-600">Menyusun penjelasan...</p>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-2 rounded-lg bg-indigo-50 p-3 text-sm leading-relaxed text-indigo-950">
          <p className="font-semibold text-indigo-900">
            {result.fallback ? 'Penjelasan bawaan' : 'Penjelasan AI (bisa keliru)'}
          </p>
          <p className="mt-1">{result.explanation}</p>
        </div>
      )}
    </div>
  );
}