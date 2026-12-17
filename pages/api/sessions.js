import { withPrisma } from '../../src/lib/prisma';
import { getUserFromRequest } from '../../src/lib/auth';
import { PLANS, getPlanKey } from '../../src/lib/plans';

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return withPrisma(async (prisma) => {
    const user = await getUserFromRequest(req, prisma);
    if (!user) {
      return res.status(401).json({ error: 'Silakan masuk untuk menyimpan riwayat.' });
    }

    const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Data sesi tidak valid.' });
  }

  const { type, theta, scoreMin, scoreMax, answers } = body;

  if (type !== 'placement' && type !== 'latihan') {
    return res.status(400).json({ error: 'Tipe sesi tidak valid.' });
  }

  if (!Number.isFinite(theta)) {
    return res.status(400).json({ error: 'Nilai theta tidak valid.' });
  }

  if (!Number.isInteger(scoreMin) || !Number.isInteger(scoreMax)) {
    return res.status(400).json({ error: 'Nilai skor tidak valid.' });
  }

  if (!Array.isArray(answers) || answers.length === 0) {
    return res.status(400).json({ error: 'Data jawaban tidak valid.' });
  }

  for (const answer of answers) {
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
      return res.status(400).json({ error: 'Data jawaban tidak valid.' });
    }

    if (!Number.isInteger(answer.questionId)) {
      return res.status(400).json({ error: 'ID soal tidak valid.' });
    }

    if (typeof answer.topic !== 'string' || answer.topic.trim() === '') {
      return res.status(400).json({ error: 'Topik jawaban tidak valid.' });
    }

    if (typeof answer.section !== 'string' || answer.section.trim() === '') {
      return res.status(400).json({ error: 'Bagian jawaban tidak valid.' });
    }

    if (typeof answer.correct !== 'boolean') {
      return res.status(400).json({ error: 'Status jawaban tidak valid.' });
    }
  }

  const date = todayString();

  try {
    const planKey = getPlanKey(user);
    const practiceLimit = PLANS[planKey].practicePerDay;

    if (type === 'latihan' && practiceLimit !== null) {
      const activity = await prisma.dailyActivity.findUnique({
        where: {
          userId_date: {
            userId: user.id,
            date,
          },
        },
        select: {
          questionsAnswered: true,
        },
      });

      if (activity && activity.questionsAnswered >= practiceLimit) {
        return res.status(403).json({ error: 'Batas harian paket Gratis' });
      }
    }

    const saved = await prisma.$transaction(async (tx) => {
      const session = await tx.testSession.create({
        data: {
          userId: user.id,
          type,
          theta,
          scoreMin,
          scoreMax,
          questionCount: answers.length,
        },
      });

      await tx.answer.createMany({
        data: answers.map((answer) => ({
          sessionId: session.id,
          questionId: answer.questionId,
          topic: answer.topic,
          section: answer.section,
          correct: answer.correct,
        })),
      });

      const activity = await tx.dailyActivity.upsert({
        where: {
          userId_date: {
            userId: user.id,
            date,
          },
        },
        update: {
          questionsAnswered: {
            increment: answers.length,
          },
        },
        create: {
          userId: user.id,
          date,
          questionsAnswered: answers.length,
        },
      });

      return { session, activity };
    });

    return res.status(201).json({
      success: true,
      id: saved.session.id,
      sessionId: saved.session.id,
      type: saved.session.type,
      theta: saved.session.theta,
      scoreMin: saved.session.scoreMin,
      scoreMax: saved.session.scoreMax,
      questionCount: saved.session.questionCount,
      dailyActivity: saved.activity,
    });
  } catch (error) {
    console.error('POST /api/sessions failed:', error.message);
    return res.status(500).json({ error: 'Gagal menyimpan sesi.' });
  }
  });
}