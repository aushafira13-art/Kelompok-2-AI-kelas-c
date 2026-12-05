import { getCurrentUser } from './sessionSync';
import { isPremium } from './plans';

const AI_DAILY_KEY = 'stoefl_ai_daily';
const AI_DAILY_LIMIT = 3;

export const AI_UPGRADE_MESSAGE =
  'Batas harian penjelasan AI untuk Gratis/tamu adalah 3 per hari. Upgrade ke Pro (mode demo) untuk akses tanpa batas.';

function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function getLocalStorage() {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function readGuestDaily() {
  const today = todayString();
  const storage = getLocalStorage();
  if (!storage) return { tanggal: today, jumlah: 0 };

  try {
    const raw = storage.getItem(AI_DAILY_KEY);
    const parsed = raw ? JSON.parse(raw) : null;

    if (typeof parsed === 'number' && Number.isFinite(parsed)) {
      return { tanggal: today, jumlah: parsed };
    }

    if (parsed && parsed.tanggal === today && Number.isFinite(parsed.jumlah)) {
      return { tanggal: today, jumlah: parsed.jumlah };
    }
  } catch {
    /* abaikan data rusak */
  }

  return { tanggal: today, jumlah: 0 };
}

function writeGuestDaily(jumlah) {
  const storage = getLocalStorage();
  if (!storage) return;

  try {
    storage.setItem(AI_DAILY_KEY, JSON.stringify({ tanggal: todayString(), jumlah }));
  } catch {
    /* abaikan */
  }
}

export async function explainQuestion({ question, chosenIndex, level }) {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    user = null;
  }

  const premium = Boolean(user && isPremium(user));
  const guest = !user;

  if (!premium && guest) {
    const daily = readGuestDaily();
    if (daily.jumlah >= AI_DAILY_LIMIT) {
      return { ok: false, code: 'upgrade', message: AI_UPGRADE_MESSAGE };
    }
  }

  try {
    const response = await fetch('/api/explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId: question.id, chosenIndex, level }),
    });

    const data = await response.json().catch(() => null);

    if (response.status === 429) {
      return {
        ok: false,
        code: 'upgrade',
        message: (data && data.error) || AI_UPGRADE_MESSAGE,
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        code: 'error',
        message: (data && data.error) || 'Gagal memuat penjelasan. Coba lagi.',
      };
    }

    if (!data || typeof data.explanation !== 'string') {
      return {
        ok: false,
        code: 'error',
        message: 'Respons penjelasan tidak valid.',
      };
    }

    if (guest) {
      const daily = readGuestDaily();
      writeGuestDaily(daily.jumlah + 1);
    }

    return {
      ok: true,
      explanation: data.explanation,
      fallback: Boolean(data.fallback),
      cached: Boolean(data.cached),
    };
  } catch {
    return {
      ok: false,
      code: 'error',
      message: 'Koneksi gagal. Coba lagi.',
    };
  }
}