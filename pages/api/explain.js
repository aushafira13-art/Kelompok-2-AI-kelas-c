import { questions } from '../../src/lib/questions';
import { generateText } from '../../src/lib/gemini';
import { prisma } from '../../src/lib/prisma';
import { getUserFromRequest } from '../../src/lib/auth';
import { isPremium } from '../../src/lib/plans';

const AI_DAILY_LIMIT = 3;
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const UPGRADE_MESSAGE =
  'Batas harian penjelasan AI untuk paket Gratis adalah 3 per hari. Upgrade ke Pro (mode demo) untuk akses tanpa batas.';

const explanationCache = new Map();
const rateLimitStore = new Map();

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedIp = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const ip = (forwardedIp || req.socket?.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();
  return ip || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const timestamps = (rateLimitStore.get(ip) || []).filter(
    (time) => now - time < RATE_LIMIT_WINDOW_MS,
  );

  if (timestamps.length === 0) {
    rateLimitStore.delete(ip);
  }

  if (timestamps.length >= RATE_LIMIT_MAX) {
    rateLimitStore.set(ip, timestamps);
    return true;
  }

  timestamps.push(now);
  rateLimitStore.set(ip, timestamps);
  return false;
}

async function incrementUsage(userId, date, kind = 'explain') {
  await prisma.aiUsage.upsert({
    where: { userId_date_kind: { userId, date, kind } },
    update: { count: { increment: 1 } },
    create: { userId, date, kind, count: 1 },
  });
}

function buildSystemPrompt(level) {
  const levelHint =
    level === 'sederhana'
      ? 'Untuk level sederhana, jelaskan seperti ke pemula dengan analogi sehari-hari yang sederhana.'
      : 'Untuk level normal, gunakan bahasa yang jelas dan ringkas.';

  return `Anda adalah tutor TOEFL ITP untuk pelajar Indonesia. Jawab selalu dalam Bahasa Indonesia dan maksimal 5 kalimat. Jelaskan mengapa pilihan pengguna benar atau salah, sebutkan aturan grammar atau strategi membaca yang relevan, dan berikan satu contoh kalimat. Jangan mengubah kunci jawaban. ${levelHint}`;
}

function buildUserPrompt(question, chosenIndex, level) {
  const letters = ['A', 'B', 'C', 'D'];
  const options = question.options
    .map((option, index) => `${letters[index]}. ${option}`)
    .join('\n');

  return [
    'Soal TOEFL ITP:',
    question.text,
    '',
    'Opsi:',
    options,
    '',
    `Pengguna memilih: ${letters[chosenIndex]}.`,
    `Kunci jawaban: ${letters[question.answerIndex]}.`,
    `Level: ${level === 'sederhana' ? 'sederhana' : 'normal'}.`,
    '',
    'Jelaskan mengapa pilihan pengguna benar atau salah, sebutkan aturan grammar atau strategi membaca yang relevan, dan berikan satu contoh kalimat dalam Bahasa Indonesia. Jangan mengubah kunci jawaban.',
  ].join('\n');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return res
      .status(429)
      .json({ error: 'Terlalu banyak permintaan. Coba lagi dalam sebentar.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Data permintaan tidak valid.' });
    }
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Data permintaan tidak valid.' });
  }

  const { questionId, chosenIndex, level } = body;
  const normalizedQuestionId = Number(questionId);

  if (
    questionId === undefined ||
    questionId === null ||
    questionId === '' ||
    !Number.isInteger(normalizedQuestionId)
  ) {
    return res.status(400).json({ error: 'questionId tidak valid.' });
  }

  if (!Number.isInteger(chosenIndex) || chosenIndex < 0 || chosenIndex > 3) {
    return res.status(400).json({ error: 'Pilihan jawaban tidak valid.' });
  }

  if (level !== 'normal' && level !== 'sederhana') {
    return res.status(400).json({ error: 'Level penjelasan tidak valid.' });
  }

  const question = questions.find((item) => item.id === normalizedQuestionId);
  if (!question) {
    return res.status(404).json({ error: 'Soal tidak ditemukan.' });
  }

  if (
    !Array.isArray(question.options) ||
    question.options.length === 0 ||
    chosenIndex >= question.options.length ||
    !Number.isInteger(question.answerIndex) ||
    question.answerIndex < 0 ||
    question.answerIndex >= question.options.length
  ) {
    return res.status(400).json({ error: 'Soal tidak valid.' });
  }

  const user = await getUserFromRequest(req);
  const premium = Boolean(user && isPremium(user));
  const date = todayString();

  if (user && !premium) {
    const usage = await prisma.aiUsage.findUnique({
      where: {
        userId_date_kind: { userId: user.id, date, kind: 'explain' },
      },
      select: { count: true },
    });

    if (usage && usage.count >= AI_DAILY_LIMIT) {
      return res.status(429).json({ error: UPGRADE_MESSAGE });
    }
  }

  const cacheKey = `${question.id}:${chosenIndex}:${level}`;
  const cached = explanationCache.get(cacheKey);

  if (cached) {
    if (user && !premium) {
      await incrementUsage(user.id, date);
    }

    return res.status(200).json({
      explanation: cached.explanation,
      fallback: false,
      questionId: question.id,
      chosenIndex,
      level,
      correctIndex: question.answerIndex,
      cached: true,
    });
  }

  let result;

  try {
    const text = await generateText({
      system: buildSystemPrompt(level),
      prompt: buildUserPrompt(question, chosenIndex, level),
    });

    result = { explanation: text, fallback: false };
    explanationCache.set(cacheKey, result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`AI explanation failed: ${message}`);
    result = {
      explanation:
        question.explanation ||
        'Jawaban terbaik mengikuti aturan grammar dan konteks soal. Periksa kembali pilihan yang dipilih.',
      fallback: true,
    };
  }

  if (user && !premium) {
    await incrementUsage(user.id, date);
  }

  return res.status(200).json({
    explanation: result.explanation,
    fallback: result.fallback,
    questionId: question.id,
    chosenIndex,
    level,
    correctIndex: question.answerIndex,
    cached: false,
  });
}