import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useRef, useState } from 'react';

export default function Daftar() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);

  async function handleSubmit(e) {
    e.preventDefault();

    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);
    setError('');

    if (!name.trim()) {
      setError('Nama wajib diisi.');
      setLoading(false);
      submitting.current = false;
      return;
    }

    if (!email.trim()) {
      setError('Email wajib diisi.');
      setLoading(false);
      submitting.current = false;
      return;
    }

    if (password.length < 8) {
      setError('Password minimal 8 karakter.');
      setLoading(false);
      submitting.current = false;
      return;
    }

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Gagal mendaftar. Coba lagi.');
        return;
      }

      router.push('/dashboard');
    } catch (err) {
      setError('Tidak bisa terhubung. Coba lagi.');
    } finally {
      setLoading(false);
      submitting.current = false;
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <Head>
        <title>Daftar | STOEFL</title>
      </Head>

      <div className="mx-auto w-full max-w-md">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h1 className="text-2xl font-bold text-slate-900">Daftar</h1>
          <p className="mt-1 text-sm text-slate-600">
            Buat akun gratis untuk mulai latihan dan lihat progresmu.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-slate-700">
                Nama
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama kamu"
                autoComplete="name"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                autoComplete="new-password"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            <button
              type="submit"
              onClick={handleSubmit}
              disabled={loading}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Memproses...' : 'Daftar'}
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-slate-600">
            Sudah punya akun?{' '}
            <Link href="/login" className="font-medium text-indigo-600 hover:underline">
              Masuk
            </Link>
          </p>
        </div>

        <p className="mt-4 text-center text-xs text-slate-500">
          Dengan mendaftar, kamu setuju dengan prototipe ini. Estimasi skor bukan jaminan hasil tes resmi.
        </p>
      </div>
    </div>
  );
}