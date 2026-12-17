import { withPrisma } from '../../src/lib/prisma';
import { getUserFromRequest } from '../../src/lib/auth';

function shiftDate(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function calculateStreak(activity, today) {
  const dates = new Set(activity.map((item) => item.date));
  if (dates.size === 0) return 0;

  const yesterday = shiftDate(today, -1);
  let cursor = dates.has(today) ? today : dates.has(yesterday) ? yesterday : null;
  if (!cursor) return 0;

  let streak = 0;
  while (dates.has(cursor)) {
    streak += 1;
    cursor = shiftDate(cursor, -1);
  }

  return streak;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return withPrisma(async (prisma) => {
    const user = await getUserFromRequest(req, prisma);
    if (!user) {
      return res.status(401).json({ error: 'Silakan masuk untuk melihat riwayat.' });
    }

    try {
    const sessions = await prisma.testSession.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        type: true,
        theta: true,
        scoreMin: true,
        scoreMax: true,
        questionCount: true,
        createdAt: true,
      },
    });

    const sessionIds = sessions.map((session) => session.id);
    const answers = sessionIds.length
      ? await prisma.answer.findMany({
          where: { sessionId: { in: sessionIds } },
          select: {
            sessionId: true,
            topic: true,
            correct: true,
          },
        })
      : [];

    const answersBySession = new Map();
    const topicMap = new Map();

    for (const answer of answers) {
      if (!answersBySession.has(answer.sessionId)) {
        answersBySession.set(answer.sessionId, []);
      }
      answersBySession.get(answer.sessionId).push(answer);

      if (!topicMap.has(answer.topic)) {
        topicMap.set(answer.topic, { correct: 0, total: 0 });
      }

      const topic = topicMap.get(answer.topic);
      topic.total += 1;
      if (answer.correct) topic.correct += 1;
    }

    const sessionsWithDetails = sessions.map((session) => {
      const sessionAnswers = answersBySession.get(session.id) || [];
      return {
        ...session,
        correctCount: sessionAnswers.filter((answer) => answer.correct).length,
        totalQuestions: sessionAnswers.length || session.questionCount,
      };
    });

    const topicSummary = Array.from(topicMap.entries())
      .map(([topic, data]) => ({
        topic,
        correct: data.correct,
        total: data.total,
        percentage: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
      }))
      .sort((a, b) => a.percentage - b.percentage);

    const totalQuestions = sessions.reduce(
      (sum, session) => sum + session.questionCount,
      0
    );

    const dailyActivity = await prisma.dailyActivity.findMany({
      where: { userId: user.id },
      orderBy: { date: 'desc' },
      select: {
        date: true,
        questionsAnswered: true,
      },
    });

    const today = new Date().toISOString().slice(0, 10);
    const streak = calculateStreak(dailyActivity, today);
    const latestSession = sessionsWithDetails[0] || null;

    return res.status(200).json({
      sessions: sessionsWithDetails,
      latestSession,
      topicSummary,
      topics: topicSummary,
      totalQuestions,
      totalSoal: totalQuestions,
      streak,
      streakHarian: streak,
      dailyActivity,
      today,
    });
  } catch (error) {
    console.error('GET /api/history failed:', error.message);
    return res.status(500).json({ error: 'Gagal memuat riwayat.' });
  }
  });
}