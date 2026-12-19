import { PLANS } from './plans';

const COACH_DAILY_KEY = 'stoefl_coach_daily';
const COACH_USED_KEY = 'stoefl_coach_used';

export const COACH_DAILY_LIMIT = PLANS.free.coachPerDay;

export const COACH_UPGRADE_MESSAGE =
  'Batas pesan Coach AI paket kamu hari ini tercapai. Coach AI penuh tersedia di paket Sprint (mode demo).';

export function getCoachLimit(planKey) {
  return PLANS[planKey]?.coachPerDay ?? PLANS.free.coachPerDay;
}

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

function readJSON(key, fallback) {
  const storage = getLocalStorage();
  if (!storage) return fallback;

  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  const storage = getLocalStorage();
  if (!storage) return;

  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    /* abaikan */
  }
}

function readGuestDaily() {
  const today = todayString();
  const parsed = readJSON(COACH_DAILY_KEY, null);

  if (typeof parsed === 'number' && Number.isFinite(parsed)) {
    return { tanggal: today, jumlah: parsed };
  }

  if (parsed && parsed.tanggal === today && Number.isFinite(parsed.jumlah)) {
    return { tanggal: today, jumlah: parsed.jumlah };
  }

  return { tanggal: today, jumlah: 0 };
}

function writeGuestDaily(jumlah) {
  writeJSON(COACH_DAILY_KEY, { tanggal: todayString(), jumlah });
}

export function getGuestCoachCount() {
  return readGuestDaily().jumlah;
}

export function incrementGuestCoachCount() {
  const { jumlah } = readGuestDaily();
  writeGuestDaily(jumlah + 1);
}

function readCoachDaily() {
  const today = todayString();
  const parsed = readJSON(COACH_USED_KEY, null);

  if (parsed && parsed.tanggal === today && Number.isFinite(parsed.jumlah)) {
    return { tanggal: today, jumlah: parsed.jumlah };
  }

  return { tanggal: today, jumlah: 0 };
}

function writeCoachDaily(jumlah) {
  writeJSON(COACH_USED_KEY, { tanggal: todayString(), jumlah });
}

export function getCoachCount() {
  return readCoachDaily().jumlah;
}

export function incrementCoachCount() {
  const { jumlah } = readCoachDaily();
  writeCoachDaily(jumlah + 1);
}

function toNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : null;
}

export function getGuestCoachSummary() {
  const result = readJSON('stoefl_result', null);
  const history = readJSON('stoefl_history', []);
  const streakRaw = readJSON('stoefl_streak', null);

  const answers = result && Array.isArray(result.answers) ? result.answers : [];
  const topicMap = new Map();

  for (const answer of answers) {
    if (!answer || typeof answer.topic !== 'string') continue;

    if (!topicMap.has(answer.topic)) {
      topicMap.set(answer.topic, { correct: 0, total: 0 });
    }

    const topic = topicMap.get(answer.topic);
    topic.total += 1;
    if (answer.correct) topic.correct += 1;
  }

  const weakestTopics = Array.from(topicMap.entries())
    .map(([topic, data]) => ({
      topic,
      accuracy: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
    }))
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 3);

  const scoreRange =
    result && result.scoreRange && typeof result.scoreRange === 'object'
      ? result.scoreRange
      : null;

  const historyTotal = Array.isArray(history)
    ? history.reduce(
        (sum, entry) =>
          sum + (entry && Number.isFinite(Number(entry.jumlahSoal)) ? Number(entry.jumlahSoal) : 0),
        0,
      )
    : 0;

  const totalQuestions = Math.max(
    answers.length,
    Number.isFinite(historyTotal) ? historyTotal : 0,
  );

  const streak =
    typeof streakRaw === 'number'
      ? streakRaw
      : streakRaw && Number.isFinite(Number(streakRaw.streak))
        ? Number(streakRaw.streak)
        : 0;

  return {
    plan: 'guest',
    scoreMin: scoreRange ? toNumber(scoreRange.min) : null,
    scoreMax: scoreRange ? toNumber(scoreRange.max) : null,
    streak: toNumber(streak),
    totalQuestions: toNumber(totalQuestions),
    weakestTopics,
  };
}